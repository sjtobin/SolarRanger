from celery import Celery

import redis
import time

r = redis.Redis(host='job_queue', port='6379', decode_responses=True)

app = Celery('worker', broker='redis://job_queue:6379/0')
