# Backend architecture documentation

## Manager

Manager service controls traffic between services. Talks to frontend. Creates
jobs and reads from database when jobs complete. Polls job completion queue.

    Create user        -> send email 
    Authenticate user  -> true / false
    Verify user        -> (authentication and verification 2 step communication
    between manager and user management)
    
    
    
    

User Management service polls redis for jobs, processes data and writes to its
own database. 

    Uses fastAPI and other python libraries
    Creates / verifies user accounts
    Generates tokens
    Authenticates for 2FA
    
## OpenEO 

The openeo-data-service is written in Python and uses the micromamba package manager. It polls the redis openeo:jobs for job requests. On receiving a job request for a user-defined map area it fills out a call to 2 openeo APIs:

    - copernicus to obtain radiation and cloud coverage data 
    - eo4eu to obtain elevation/slope data

Upon receipt of the data, it calculates solar power potential estimates over the user-defined area, represented as a heatmp(-overlay) (png format) along with a range of related statistics (json format). The job results are stored in the data volume. Once the job has completed, the service submits a results message to the openeo:results redis stream to the redis service. The job status is propagated by the backend manager and the frontend & nginx to the client, and the frontend then loads the heatmap overlay (TBD: also pass and display statistics).
