import redis


def main():
    r = redis.Redis(host='job_queue', port='6379', decode_responses=True)
    r.set('foo', 'bar')

    while (True):
        continue   
        # print(r.get('foo'))


if __name__ == "__main__":
    main()
