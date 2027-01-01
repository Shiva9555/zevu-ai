"""Phase 2 tests: memory, goals, plans, users privacy. Run: python test_phase2.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from memory import MemoryStore
from goals import GoalStore
from plans import Usage
from users import UserStore
from spaces import SpaceStore
from calendar_tool import CalendarStore
from background import run_daily

def test_memory_private():
    m = MemoryStore()
    m.add("siva", "Goal: Data Science job")
    m.add("other", "Secret of other")
    assert m.list("siva") == ["Goal: Data Science job"]
    assert "Secret" not in m.recall("siva")
    p = m.set_personality("siva", agent_name="Jaddo", style="simple")
    assert "Jaddo" in p.system_prompt("Siva")

def test_goals_tasks():
    g = GoalStore()
    goal = g.add_goal("siva", "Get DS job", 40)
    assert g.set_progress("siva", goal["id"], 150)["progress"] == 100
    t = g.add_task("siva", "Fill form")
    g.toggle_task("siva", t["id"])
    today = g.today("siva")
    assert today["done"] == 1 and today["total"] == 1
    try:
        g.set_progress("other", goal["id"], 10); assert False
    except KeyError:
        pass

def test_plans_limit():
    u = Usage()
    for _ in range(2):
        ok, used, limit = u.check_and_count("siva", "music")
        assert ok
    ok, used, limit = u.check_and_count("siva", "music")
    assert not ok and limit == 2  # free plan music limit
    u.set_plan("siva", "plus")
    ok, _, limit = u.check_and_count("siva", "music")
    assert ok and limit == 50

def test_users_login_privacy():
    s = UserStore()
    user = s.register("Kuruva Siva", "siva@example.com", "longpassword1")
    login = s.login("siva@example.com", "longpassword1")
    assert s.owns(login["token"], user["id"])
    assert not s.owns(login["token"], "someone-else")
    try:
        s.login("siva@example.com", "wrongpassword"); assert False
    except ValueError:
        pass

def test_spaces_calendar_background():
    sp = SpaceStore()
    space = sp.create("siva", "job_tracker")
    sp.add_row("siva", space["id"], ["Example", "DS Fresher", "Applied", "Wait"])
    assert sp.list("siva")[0]["rows"]
    cal = CalendarStore()
    cal.add("siva", "Interview", "2027-01-02T10:00")
    assert cal.upcoming("siva", "2027-01-01T00:00")
    out = run_daily("siva")
    assert out["approval_needed_before_sending"] is True and len(out["results"]) == 3

if __name__ == "__main__":
    test_memory_private(); test_goals_tasks(); test_plans_limit()
    test_users_login_privacy(); test_spaces_calendar_background()
    print("phase2 tests passed: 5/5")
