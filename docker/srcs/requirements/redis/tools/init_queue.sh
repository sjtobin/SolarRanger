#!/bin/sh

# script causing redis to restart
set -e

until redis-cli ping > /dev/null 2>&1; do
	sleep 0.2
done

redis-cli RPUSH openEO_job_queue job jobbo jobino
