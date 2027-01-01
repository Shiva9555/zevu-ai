import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..'))
import jobs,social
from guardrail import store
def test_job_ready_not_fake():
    d=jobs.make_application_draft('siva','Acme','Data Scientist','jd','https://example.com/apply')
    a=store.approve(d['id'],d['hash']); r=jobs.execute_application(a)
    assert r['submitted'] is False and r['status']=='ready_to_submit'
def test_social_ready_not_fake():
    d=social.make_post_draft('siva','linkedin',text='Hello')
    a=store.approve(d['id'],d['hash']); r=social.execute_post(a)
    assert r['posted'] is False and r['status']=='ready_to_post'
