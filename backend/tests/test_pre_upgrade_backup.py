"""结构升级前自动备份(v1.3.0)。

v1.3.0 首次改动资料表结构,用 latest 映像的学校看不到「升级前请备份」的说明,
所以 api 容器启动时由系统自己在升级前备份。用户定案:备份失败照常升级并提示;
升级前备份也轮替,只留最新 3 份(退回旧版只要最新那一份)。
"""

import os

import pytest

from app.models.user import Role
from app.scripts.migrate import Outcome, prepare_and_upgrade
from app.services import backup, upgrade_notice
from tests.conftest import grant_grades, make_user


class _Spy:
    def __init__(self, fail: bool = False):
        self.fail, self.backups, self.upgrades = fail, 0, 0

    def backup(self) -> str:
        self.backups += 1
        if self.fail:
            raise backup.BackupError("磁碟空间不足")
        return "backup_20261018_100000_preupgrade.dump"

    def upgrade(self) -> None:
        self.upgrades += 1


def test_pending_migration_backs_up_first_then_upgrades():
    spy = _Spy()
    out = prepare_and_upgrade("0017_class_name_unique", "0018_alternate_weeks",
                              spy.backup, spy.upgrade)
    assert (spy.backups, spy.upgrades) == (1, 1)
    assert out == Outcome(upgraded=True, backup="backup_20261018_100000_preupgrade.dump")


def test_backup_failure_still_upgrades_and_reports_why():
    """备份失败照常升级——拒绝启动会让用 latest 的学校整套系统停摆。"""
    spy = _Spy(fail=True)
    out = prepare_and_upgrade("0017_class_name_unique", "0018_alternate_weeks",
                              spy.backup, spy.upgrade)
    assert spy.upgrades == 1
    assert out.upgraded and out.backup == "" and "磁碟空间不足" in out.error


def test_no_backup_when_already_up_to_date():
    spy = _Spy()
    out = prepare_and_upgrade("0018_alternate_weeks", "0018_alternate_weeks",
                              spy.backup, spy.upgrade)
    assert spy.backups == 0 and spy.upgrades == 1   # 与先前的 alembic upgrade head 相同(无动作)
    assert out == Outcome(upgraded=False)


def test_no_backup_on_a_fresh_install():
    """全新安装:资料库没有任何迁移纪录,没有资料可备份。"""
    spy = _Spy()
    out = prepare_and_upgrade(None, "0018_alternate_weeks", spy.backup, spy.upgrade)
    assert spy.backups == 0 and spy.upgrades == 1
    assert out.upgraded and out.backup == "" and out.error == ""


# ── 升级前备份也轮替,只留最新 3 份 ────────────────
@pytest.fixture
def backup_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(backup.settings, "backup_dir", str(tmp_path))
    return tmp_path


def _touch(d, name):
    (d / name).write_bytes(b"PGDMP")


def test_preupgrade_rotation_keeps_newest_three(backup_dir):
    # 5 份升级前备份(11-18 那种每分钟一次的升级攒出来的) + 7 份每日备份
    for day in range(1, 6):
        _touch(backup_dir, f"backup_202611{day:02d}_030000_preupgrade.dump")
    for day in range(2, 9):
        _touch(backup_dir, f"backup_202610{day:02d}_030000_auto.dump")
    # 最旧那份升级前备份带附件包,应随 .dump 一起删;最新那份的附件包应留下
    _touch(backup_dir, "backup_20261101_030000_preupgrade.tar.gz")
    _touch(backup_dir, "backup_20261105_030000_preupgrade.tar.gz")

    removed = backup.prune(keep=3)
    left = sorted(os.listdir(backup_dir))
    # 升级前备份只留最新 3 份
    assert [n for n in left if n.endswith("_preupgrade.dump")] == [
        "backup_20261103_030000_preupgrade.dump",
        "backup_20261104_030000_preupgrade.dump",
        "backup_20261105_030000_preupgrade.dump",
    ]
    # 每日备份仍留最新 3 份
    assert len([n for n in left if n.endswith("_auto.dump")]) == 3
    # 被删的 2 份升级前 + 4 份每日,外加旧升级前备份的附件包
    assert len([n for n in removed if n.endswith("_preupgrade.dump")]) == 2
    assert len([n for n in removed if n.endswith("_auto.dump")]) == 4
    assert "backup_20261101_030000_preupgrade.tar.gz" in removed
    assert (backup_dir / "backup_20261105_030000_preupgrade.tar.gz").exists()
    # 清单上照常列出,并标示「升级前自动备份」
    reasons = {b.name: b.reason for b in backup.list_backups()}
    assert reasons["backup_20261105_030000_preupgrade.dump"] == "preupgrade"


# ── 系统管理员看到的提示 ───────────────
def test_upgrade_notice_is_shown_to_admins_until_dismissed(env):
    client, db = env
    make_user(db, "root", "password123", roles=[Role.admin])
    client.post("/api/auth/login", json={"username": "root", "password": "password123"})
    assert client.get("/api/system/upgrade-notice").json() is None

    upgrade_notice.save(db, {
        "version": "v1.3.0", "from_revision": "0017_class_name_unique",
        "to_revision": "0018_alternate_weeks", "at": "2026-10-18 10:00",
        "backup": "backup_20261018_100000_preupgrade.dump", "error": "",
    })
    db.commit()
    notice = client.get("/api/system/upgrade-notice").json()
    assert notice == {"version": "v1.3.0", "at": "2026-10-18 10:00",
                      "backup": "backup_20261018_100000_preupgrade.dump", "error": ""}

    assert client.post("/api/system/upgrade-notice/dismiss").status_code == 204
    assert client.get("/api/system/upgrade-notice").json() is None


def test_upgrade_notice_is_admin_only(env):
    client, db = env
    grant_grades(db, make_user(db, "s", "password123", roles=[Role.director]))
    client.post("/api/auth/login", json={"username": "s", "password": "password123"})
    assert client.get("/api/system/upgrade-notice").status_code == 403
