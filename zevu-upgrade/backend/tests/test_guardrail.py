import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from guardrail import DraftStore, payload_hash

def test_hash_deterministic():
    a={"b":2,"a":1}; b={"a":1,"b":2}
    assert payload_hash(a)==payload_hash(b)

def test_approve_ok_and_tamper_fails():
    s=DraftStore(); d=s.create("send_email",{"to":"x@y.com","body":"hi"})
    assert s.approve(d["id"], d["hash"])["status"]=="approved"
    s2=DraftStore(); d2=s2.create("send_email",{"to":"x@y.com","body":"hi"})
    try:
        s2.approve(d2["id"], "0"*64); assert False
    except ValueError: pass
