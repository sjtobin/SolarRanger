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
    
OpenEO 
