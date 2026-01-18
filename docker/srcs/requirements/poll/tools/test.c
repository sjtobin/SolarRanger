#include <stdio.h>
#include <stdlib.h>
#include <hiredis/hiredis.h>

int main() {

    redisContext *c = redisConnect("job_queue", 6379);

	// error will cause exit and container restart
	// how do we deal with errors at the compose level?
	if (c == NULL || c->err) {
			perror("Failed to connect");
			exit(1);
	}
	while (1) {
		
		redisReply *reply = redisCommand(c, "BRPOP openEO_job_queue 0");
		FILE *f = fopen("log_job.log", "a");
		fprintf(f, "job: %s\n", reply->str);
		fclose(f);
		freeReplyObject(reply);
	}
	redisFree(c);

}
