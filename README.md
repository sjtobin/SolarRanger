*This project has been created as part of the 42 curriculum by iverniho, jbeck,
lworden, stobin, tthajan*

# Inception: SolarScout

## Description
SolarScout is a geospatial research and decision support platform for
governments, investors and startups evaluating new solar power plants
developments. By leveraging satellite data, it enables users to find optimal
locations for building solar power infrastructure.

Using openEO's APIs, SolarScout retrieves, summarizes and analyzes solar
radiation data in user-selected geopraphic areas. The platform transforms this
data into heatmaps to allow optimization of solar panel construction to match
regional capacity and seasonal demand. Further development is under way to
complement these insights with cross references to other data sets (land prices,
grid proximity, transmission infrastructure, terrain and local/regional
regulation) allowing users to build a comprehensive economic and feasability
analysis.


### Goal
The purpose of the project is to enable technical and non-technical stakeholders
in solar power projects to quickly assess whether a location is promising for
development. It achieves these goals by...

- offering a user-friendly and intuitive interface for area selection and job
submission
- fully automating data retrieval from openEO and spatiotemperal analysis
- providing understandable and usable outputs for feasability analyses and
workflow planning

### Overview

#### Project Name: SolarScout

#### Key Features:
- Interactive map-based area-selection within Germany
- Parallel job submission to APIs with status polling retrieval of results
- Simplification of openEO API token creation and update
- Rendering of local/global radiation heatmap with legend
- Chat assistant (LLM interface)
- User management with teams and admins
- Available in English, French and German

### MAJOR MODULES
#### Major Module
- Why you chose this module.
- What technical challenges it addresses.
- How it adds value to your project.
- Why it deserves Major module status (2 points).

#### Frontend & Backend Framework (major: 2 points) -- Stephen
- Why chosen?
  - It is a required module!
    - Next.js frontend chosen because of familiarity
    - FastAPI backend chosen for ease of use and Python base (cf. other backend
services)
- Technical challenges:
  - familiarization with frameworks (for those unfamiliar)
  - consistent integration
  - maintaining compatibility with both VMs and bare metal deployments
  - maintaining compose (dev) and stack/swarm (prod) build/deployment profiles
- Added value:
  - modularity of code base
  - ease of maintenance
- Why major?
  - core of architecture
  - both parts are fully framework-based
  - integration of components is of considerable complexity

#### Backend as Microservices (major: 2 points) -- Leon
- Why chosen?
  - Conceptually the platform consists of several clearly distinguishable
funcational services. Microservice architecture allows for modularity and clear
ownership of these services.
- Technical challenges:
  - Consistent integration of services (esp. regarding network
requirements/paths)
  - Maintaining docker-compose.yaml, docker-stack.yaml and keeping them aligned
- Added value:
  - Ease of bug localization --> easier bug fixes in the long term
  - Capability of fine-grained allocation of resources when scaling up
  - Allows for scaling up at a later date
  - Facilitates independent development of features
- Why major?
  - The backend consists of one "backend manager" and seven other services (8
services in total)
  - Each service took substantial work to set up
  - Combining the services took further collaborative adaptation to ensure each
service's requirements were met 

#### Standard User Management and Authentication (major: 2 points) -- Joschka
- Why chosen?
  - SolarScout is a platform where users interact with geospatial analysis tools
and external APIs. A secure authentication system is necessary to ensure that
each user has a personal account associated with their data, API usage, and
platform activity.
  - User management allows individuals to maintain their profiles and access
their own analysis workflows within the platform.
  - Authentication also protects sensitive operations such as API requests and
job submissions to external services.
- Technical challenges:
  - Implementing secure authentication using JSON Web Tokens (JWT) to manage
stateless user sessions between the frontend and backend.
  - Ensuring secure password storage using hashing and salting techniques to
prevent credential exposure in case of database compromise.
  - Designing a user profile system that allows users to update account
information while maintaining secure access control.
- Added value:
  - Provides secure access control, ensuring that only authenticated users can
use the platform’s analysis features.
  - Allows users to manage their personal profiles and account settings within
the system.
  - Establishes a structured foundation for managing users and their
interactions with the platform.
- Why major?
  - Implementing authentication requires coordinated work across database schema
design, backend authentication logic, API security, and frontend interfaces.
  - Since secure user identity management is essential for protecting the system
and its services, it represents a core architectural component of the platform.

#### Advanced Permission Systems (major: 2 points) -- Joschka
- Why chosen?
  - SolarScout includes different types of users with varying levels of
responsibility within the platform, such as standard users and administrators.
  - A permission system ensures that sensitive operations—such as user
management or administrative actions—are restricted to authorized roles.
  - This separation of privileges improves the security and maintainability of
the platform.
- Technical challenges:
  - Designing a role-based access control (RBAC) system that defines and manages
permissions for roles such as administrators and standard users
  - Integrating authorization checks with JWT authentication, ensuring that
protected backend routes validate both the user’s identity and their assigned
role
  - Implementing consistent role-based behavior in the frontend, so that users
only see the actions and views allowed by their permissions
- Added value:
  - Enhances application security by preventing unauthorized access to
administrative functionality.
  - Provides clear separation of responsibilities between different user roles.
  - Makes the system easier to extend and maintain by structuring permissions
through defined roles.
- Why major?
  - Implementing a role-based permission system requires integration across
database role management, backend authorization middleware, and frontend
role-based UI logic.
  - Because it controls access to sensitive platform functionality and
administrative actions, it represents a key architectural feature of the
application.

#### Advanced Analytics Dashboard (major: 2 points) - Thanakorn
- Why chosen?
  - To provide a professional-grade decision-support interface that transforms complex OpenEO satellite data into actionable financial and environmental insights.
- Technical challenges:
  - Designing a responsive, real-time polling system that synchronizes state across the map, sidebars, and dashboard components.
  - Integrating `Recharts` for interactive monthly energy/revenue visualizations with dynamic data filtering.
  - Implementing client-side PDF/CSV export functionality for generated solar reports.
- Added value:
  - Interactive charts (Line/Bar) for seasonal performance analysis.
  - Real-time job status tracking (Queued, Running, Succeeded) with manual cancellation.
  - One-click export of assessment results.
  - Customizable date-range filtering for financial ROI modeling.
- Why major?
  - Representing the primary user interface for data consumption, requiring deep integration of state management (Zustand), real-time API orchestration, and advanced data visualization libraries.

#### RAG System (major: 2 points)
- Why chosen?
  - To provide a context-aware conversational AI that answers user queries
based on a curated knowledge base using LlamaIndex and a Pinecone vector
database.
- Technical challenges:
  - Orchestrating active chat sessions and combining vector retrieval with live
Server-Sent Events (SSE) streaming for real-time responses.
  - Bootstrapping platform-specific data into the vector store ahead of time to
make the chatbot context-aware out of the box.
- Added value:
  - Empowers users to gain instant insights by directly querying the platform's
specialized knowledge base and their conversation history.
  - Provides a seamless fallback to general LLM capabilities when no relevant
specific context is found in the vector store.
- Why major?
  - It involves a highly complex pipeline connecting FastAPI, LlamaIndex,
Pinecone, and Prisma for relational data. Managing dynamic embeddings alongside
asynchronous streaming requires substantial architectural depth.

#### Solar (openEO) Data Processing Engine (major: 2 points)
- Why chosen?
  - Conceptually, it is the central component of data acquisition and analysis for the entire project. This module requests, obtains and analyzes the data, storing it in a data volume for access by the frontend.
- Technical challenges:
  - Reliably connecting to and obtaining openEO data
  - Providing usable results, even in cases where not all data was available
  - Storing results in a location and format accessible to the frontend
- Added value:
  - Connects users to a reputable and trustworthy provider of geospatial data
  - Simplifies API access, calling multiple APIs / obtaining data from multiple data sets at once
  - Constitutes the core of the data acquisition and processing
- Why major?
  - Development of this module required substantial piloting and testing of the heatmap creation and statistic calculation
  - Following piloting, it was necessary to perform major refactors of the code to allow automated calling of the functionality from the frontend via the backend manager / redis
  - The reliability of the openEO API has been variable over the course of development, with multi-day outages and thoroughgoing rewrites of the API structure taking place during development (openEO server load variation can still affect the speed / probability of of job completion/success)


#### Minor Modules Template
- Why you chose this module.
- What technical challenges it addresses.
- How it adds value to your project.
- Why it deserves Minor module status (1 point).

#### Remote Authentication with OAuth 2.0 (minor: 1 point) -- Joschka
- Why chosen?
  - OAuth 2.0 allows users to log in using existing accounts from Google
simplifying the registration process.
  - Reduces friction for users who don’t want to create a separate account and
password for SolarScout.
- Technical challenges:
  - Integrating OAuth 2.0 flows securely in a web application, including
redirect URLs, tokens, and state parameters.
  - Ensuring JWT token exchange between SolarScout’s backend and frontend after
OAuth login.
- Added value:
  - Improves user experience by allowing quick login without manual
registration.
  - Reduces the risk of weak or reused passwords by relying on trusted OAuth
providers.
  - Makes the platform more accessible to a broader audience with familiar
authentication methods.
- Why minor?
  - OAuth login enhances functionality, but it is not essential for core
SolarScout usage.
  - Implementation affects specific authentication flows only, rather than the
full platform architecture.

#### 2FA system for users (minor: 1 point) -- Joschka
- Why chosen?
  - Adding Two-Factor Authentication (2FA) increases account security, which is
important since SolarScout handles API tokens, personal settings, and
potentially sensitive geospatial data.
  - Using an authenticator app allows users to generate time-based one-time
passwords (TOTP) without relying on email or SMS, which is safer and more
reliable.
- Technical challenges:
  - Implementing TOTP generation and validation compatible with standard
authenticator apps (Google Authenticator, Authy, etc.).
  - Integrating 2FA into the existing JWT-based login flow without breaking
session management.
  - Handling enrollment, QR code generation, and recovery in case a user loses
access to their authenticator app.
- Added value:
  - Provides stronger, app-based security for user accounts, preventing
unauthorized access even if passwords are compromised.
  - Enhances user trust and confidence in the platform’s security.
  - Complements the standard authentication system and fits naturally with JWT
sessions, keeping the system robust and professional.
- Why minor?
  - 2FA improves security but is not required for normal usage of SolarScout.
  - Implementation touches only authentication flows, so it’s smaller in scope
than major modules like full RBAC or user management.

#### Server-Side Rendering (minor: 1 point) -- Thanakorn
- Why chosen?
  - Initial response is with SSR for speed and responsiveness of the site.
  - Selectively applied where it matters most to ensure high SEO visibility for public-facing reports (CSR elsewhere).
- Technical challenges:
  - Overcoming SSR limitations when integrating with client-heavy libraries such as Mapbox GL JS.
  - Managing server-side authentication tokens within Next.js App Router server components.
- Added value:
  - Faster initial page loading and Reduction in processing required of the client.
  - Enhanced search engine discoverability through fully rendered HTML content.
- Why minor?
  - It remains an architectural optimization within the chosen React framework rather than a separate service.

#### Support for Multiple Languages (minor: 1 point) -- Thanakorn
- Why chosen?
  - SolarScout serves a diverse European market where cross-border stakeholders require localized regulatory and technical data.
- Technical challenges:
  - Implementing an `i18n` system (via `next-intl`) that handles dynamic routing and localized metadata without performance regressions.
  - Maintaining consistency across English, German, and French translations for complex geospatial terminology.
- Added value:
  - Full support for EN, DE, and FR with a seamless language switcher.
  - All user-facing text, including chart legends and help tooltips, is fully translatable.
- Why minor?
  - It is a critical accessibility feature but utilizes established library patterns rather than building a custom core service.

#### Support for Additional Browsers (minor: 1 point) -- Stephen
- Why chosen?
  - Users may have strong preferences regarding browsers. This should not impact their likelihood / willingness to access SolarScout. 
- Technical challenges:
  - Resolving browser differences and browser-specific error/warnings
  - Ensuring that WebGL and related settings are enabled and remain enabled for succesful rendering of MapBox
- Added value:
  - Increases potential user base
  - Ensures that service will remain accessible in case of security breaches / obsolescence of one particular browser
- Why minor?
  - It required adjustments to the code base but no major rewrites.

#### GDPR compliance features (minor: 1 point) -- Leon
- Why chosen?
  - It is an essential part of any online service to be provided in the EU
- Technical challenges:
  - Maintaining user sovereignty over their remotely stored data
- Added value:
  - Greater user trust in the platform
  - Legal compliance in the EU and associated jurisdictions
- Why minor?
  - The requirement is to implement specific compliance features. Were the requirement for comprehensive compliance with all aspects of GDPR, we would propose that this module be recognized as major.

#### Use an ORM for DB (minor: 1 point) -- Joschka, Ivan
- Why chosen?
  - Using an ORM (Object-Relational Mapping) library simplifies interactions
with the database, letting developers work with objects in code rather than raw
SQL queries.
  - It improves developer productivity, reduces boilerplate code, and ensures
consistent database access patterns across the platform.
- Technical challenges:
  - Mapping database tables to application models while ensuring correct
relations (e.g., users, jobs, API tokens).
  - Handling data validation and type safety between the ORM models and the
backend logic.
  - Configuring migrations and schema updates to keep the database structure
synchronized with the evolving application code.
- Added value:
  - Makes database interactions safer and more maintainable, reducing the risk
of SQL injection and errors.
  - Speeds up development and testing since CRUD operations are easier to
implement.
  - Provides a consistent and centralized data model, improving readability and
long-term maintainability.
- Why minor?
  - The ORM improves workflow and code quality but does not introduce new
user-facing features or major platform functionality.
  - Its scope is limited to database abstraction, making it a minor module
rather than a major architectural feature.

#### Advanced Search (minor: 1 point) -- Thanakorn
- Why chosen?
  - To enable users to efficiently manage growing libraries of saved solar assessments and large organizational teams.
- Technical challenges:
  - Implementing performant client-side filtering and sorting for localized assessments.
  - Designing a pagination system that handles large datasets while maintaining a smooth UX.
- Added value:
  - Advanced search for team members by name or email.
  - Dynamic filtering of team roles (Admin/User) and online status.
  - Improved management of large teams through a paginated list view.
- Why minor?
  - While it improves usability significantly, it operates on a standard UX layer.



## Instructions

### Prerequisites
- Minimum hardware: 
    - 4 virtual processors, 
    - 12GB of RAM, 
    - 128GB of diskspace, 
- Modern Linux Host (e.g., Ubuntu Server 22.04)
- Up to date software packages (e.g., via `apt`): 
    - [docker.io](https://docs.docker.com/engine/install/) version >=29.2
    - make version >= 4.3
    - curl version >= 8.5
    - git version >= 2.4
    - N.B. docker must be installed following instructions at the
[link](https://docs.docker.com/engine/install/) above. The remaining
prerequisites can be installed with `apt`:
```bash
sudo apt update
sudo apt install make curl git
```

- The repo must be cloned to your host. Unless stated otherwise, commands are
assumed to be run in `bash` from the project root:
```bash
git clone https://github.com/HeartThanakorn/SolarScout.git
cd SolarScout
```

- a .env file with appropriate format and contents must be accessible at
`srcs/services/.env` (see `srcs/.env.example` for details)
- srcs/.secrets folder and files must be present after openEO refresh tokens
have been bootstrapped, before full deployment
- Installers must have accounts at https://dataspace.copernicus.eu/ and
https://eo4eu.eu/ in order obtain the necessary openEO API tokens during
deployment. Account confirmation can take ~24 hours, so this should be done in
advance of any planned deployment.

### Deployment

To obtain the necessary openEO API tokens, the following make commands should be
run from a shell at the project root before full deployment. If you are
deploying the project for full operation, use the following command:

```bash
make stack-bootstrap
```

If you are deploying for smaller scale development, use the following commands:

```bash
make compose-bootstrap
```

Then follow either the Operational or Developer deployment instructions below,
as appropriate.

#### Operational Deployment (docker swarm)
Once the tokens have been stored, the project can be fully deployed:

```bash
make deploy 
```

The deployed services can be viewed as a group and their logs can be viewed
individually with the following commands:

```bash
make stack-ps
make stack-logs SERVICE=name 
```

Type `make help` to see further related commands.

#### Developer Deployment (docker compose)
During development, developers may prefer to work with docker compose rather
than docker swarm if making modifications and testing patches. The following
constitutes a typical developer command sequence:

```bash
make build-fast
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
```

More advanced options can be found by inspecting the Makefile or entering the
command

```bash
make help
```

### Execution

1. Navigate to URL of deployed project. Locally to the host, this will be [URL1](https://127.0.0.1:443) or [URL2](https://127.0.0.1:8443). If run on the local network, the relevant IP address will have to be obtained on the computer running the server, with the return value of the following shell command:
```bash
hostname -i
```
1. Log in or follow the steps to create an account and then log in
1. View the map to identify one or more areas you would like to evaluate for
solar power potential
1. Click to select the area of interest on the map
1. Once the correct area is selected, click the "Analyze" button in the
bottom-right corner
1. The analysis job will be submitted and progress updated beneath the "Analyze"
button
1. Once the job has completed, the corresponding heatmap will be overlayed onto
the selected map area
1. The analysis, summary and associated files are available to view and download
in the analysis tab
1. Repeat the previous steps as necessary


## Team Information
- Ivan Vernihora [GitHub](https://github.com/VernihoraIvan)
  - Developer
    - Implemented RAG-LLM chatbot
    - Integrated chat history storage using Postgres and Prisma ORM
    - Added cookies consent management

- Joschka Beck [GitHub](https://github.com/beXxou)
  - Developer
    - Implemented JWT-based authentication and TOTP 2FA for secure user login
    - Integrated OAuth 2.0 remote authentication for external provider
    - Implemented database interactions using an ORM
    - Ensured secure user management flows and session handling across the
platform

- Leon Worden [GitHub](https://github.com/crispPacketTriangle)
  - Product Owner
    - Deciding features
    - Tracking backlog
    - Reviewing code quality
  - Developer
    - Architecting backend services
    - Implemeting backend logic
    - Debugging and testing

- Stephen Tobin [GitHub](https://github.com/sjtobin)
[GitUP](https://gitup.uni-potsdam.de/tobin)
[LinkedIn](https://www.linkedin.com/in/stephen-tobin-4b18404/)
[ORCiD](https://orcid.org/0000-0002-8229-289X)
  - Project Manager
    - Organized and facilitated team meetings, ensuring actionable outcomes
    - Maintained project timeline and communicated milestones
    - Established communication channels and maintained team communication
  - Developer
    - Built interface with openEO's APIs, including token acquisition and refresh workflows
    - Implemented financial and environmental analyses and extraction of statistics in discussion with with Thanakorn
    - Integrated cross-service infrastructure including Nginx routing, internal networking, secrets/cert handling in collaboration with Leon and all team members
    - Built and maintained Docker-based operational workflows across `docker-compose` (development) and Docker Swarm stack deployments (production-style deployment)

- Thanakorn Thajan [GitHub](https://github.com/HeartThanakorn)
  - Technical Lead
    - Advised team on a good selection of tech stack and software tools
  - Developer
    - Developed the end-to-end SolarScout frontend using Next.js, TypeScript, and Tailwind CSS.
    - Architected the Advanced Analytics Dashboard with interactive Recharts visualizations and real-time job polling.
    - Implemented the Internationalization (i18n) system for multi-language support (EN, DE, FR).
    - Developed core map interaction features, assessment persistence, and real-time job cancellation logic.
    - Built the Team Management system including advanced search, filtering, and paginated member lists.
    - Ensured seamless integration between frontend UI and various backend microservices.


## Project Management:
### Work Organization:
Once we had decided on our project topic, we discussed modules likely to match
the project well. Each group member selected major modules in which they had
prior experience or were enthusiastic about implementing. Initially, team
members developed their code in separate directories, before building them into
one or more docker containers. As the software matured, team members
collaborated to integrate the containers into a single coordinated docker
network.

Initially, Thanakorn and Stephen assigned tasks agreed on in meetings to team
members via the Kanban board. Subsequently, team members kept track of their own
tasks independently, revising, expanding on and updating the status of them as
appropriate. 

All team members attended a regular meeting on Fridays to update each other on
progress, get input on problems and demonstrate the current state of their
modules.

### Project management tools
For ease and convenience, since our repo is stored on GitHub, we opted to use a
*Kanban board connected to GitHub Issues* to manage tasks and workflow. This
kept all of our work and workflow accessible behind a single login.

### Communication channel
Given that we all regularly use Slack, we opted to use a Slack group chat for
our communication. As a back-up communication channel we remained available via 
our 42 Berlin email-forwarding accounts.



## Technical Stack:
- Frontend: Next.js/React/TypeScript (UI components), Zustand (map/chat state),
Mapbox, Turf (map selection)
- Backend: FastAPI (analysis jobs, chat proxy, async support)
- Datastores: Redis (job queues/coordination), PostgreSQL (user management, chatbot history storage)
- openEO: micromamba/python (geo & openeo auth/job libraries)
- Infrastructure: nginx (secure reverse proxy), docker (compose/swarm), makefile 
- LLM integration: Llamaindex and Pinecone vector database (chat-bot knowledge base)
- Particular justifications:
  - relevant library availability (e.g., python for openEO)
  - established reputation for security/usability (nginx)
  - routing, SSR and i18n support (Next.js)
  - easy coordination of asynchronous job submission (redis)



## Database Schemata (Ivan, Joschka, Leon, Stephen):
#### Chat Bot Service (Prisma / PostgreSQL)


| Model / Table | Field | Type | Modifiers / Notes |
| :--- | :--- | :--- | :--- |
| **`ChatSession`** (`chat_sessions`) | `id` | `String` | `@id`, `default(uuid())` |
| | `session_id` | `String` | `@unique` |
| | `user_id` | `String` | Owner ID (passed from Auth module) |
| | `created_at` | `DateTime` | `@default(now())` |
| **`ChatMessage`** (`chat_messages`) | `id` | `String` | `@id`, `default(uuid())` |
| | `session_id` | `String` | Relation to `ChatSession.id` |
| | `role` | `String` | Message role (sender) |
| | `content` | `String` | Message content |
| | `created_at` | `DateTime` | `@default(now())` |

#### Account Service (SQLAlchemy / PostgreSQL)


| Model / Table                    | Field             | Type       | Modifiers / Notes                    |
| :------------------------------- | :---------------- | :--------- | :----------------------------------- |
| **`User`** (`users`)             | `id`              | `UUID`     | `@id`, default `uuid4()`             |
|                                  | `email`           | `String`   | `@unique`, not null                  |
|                                  | `fullName`        | `String`   | not null                             |
|                                  | `role`            | `Enum`     | `admin \| user`, default `user`      |
|                                  | `avatarUrl`       | `String`   | nullable                             |
|                                  | `locale`          | `Enum`     | `en \| de \| fr`, default `en`       |
|                                  | `oauthProvider`   | `String`   | nullable                             |
|                                  | `totpEnabled`     | `Boolean`  | default `false`                      |
|                                  | `isActive`        | `Boolean`  | default `true`                       |
|                                  | `isVerified`      | `Boolean`  | default `false`                      |
|                                  | `isOnline`        | `Boolean`  | default `false`                      |
|                                  | `lastSeen`        | `DateTime` | nullable                             |
|                                  | `createdAt`       | `DateTime` | `@default(now())`                    |
|                                  | `updatedAt`       | `DateTime` | auto-updated                         |
|                                  | `hashedPassword`  | `String`   | nullable                             |
|                                  | `backupCodes`     | `JSON`     | nullable                             |
|                                  | `totpSecret`      | `String`   | nullable                             |
| **`Assessment`** (`assessments`) | `id`              | `UUID`     | `@id`, default `uuid4()`             |
|                                  | `user_id`         | `UUID`     | FK → `users.id`, `onDelete: CASCADE` |
|                                  | `name`            | `String`   | not null                             |
|                                  | `areaHectares`    | `Float`    | not null                             |
|                                  | `centerLat`       | `Float`    | not null                             |
|                                  | `centerLng`       | `Float`    | not null                             |
|                                  | `systemSizeKW`    | `Float`    | not null                             |
|                                  | `annualEnergyMWh` | `Float`    | not null                             |
|                                  | `annualRevenue`   | `Float`    | not null                             |
|                                  | `paybackYears`    | `Float`    | not null                             |
|                                  | `co2SavingsTons`  | `Float`    | not null                             |
|                                  | `createdAt`       | `DateTime` | `@default(now())`                    |
|                                  | `updatedAt`       | `DateTime` | auto-updated                         |
|                                  | `monthlyData`     | `JSON`     | nullable                             |
|                                  | `polygon`         | `JSON`     | nullable                             |
|                                  | `overlayUrls`     | `JSON`     | nullable                             |
|                                  | `overlayBBox`     | `JSON`     | nullable                             |
|                                  | `legend`          | `JSON`     | nullable                             |
| **`Invite`** (`invites`)         | `email`           | `String`   | `@id`, `@unique`                     |
|                                  | `role`            | `String`   | default `user`                       |
|                                  | `status`          | `String`   | default `pending`                    |

##### Relationships
  - User (1) → (Many) Assessment
  - Assessment.user_id → User.id
  - Cascade delete enabled (ondelete="CASCADE")

#### openeo-data-service Database (SQLite)

The openeo SQLite db allows the worker to keep a persistent record of jobs that have been submitted along with their results, independenly of the Redis stream.

**Table: Jobs**

|     Field      |  Type   | Purpose                                                                            |
|      ---       |   ---   |---                                                                                 |
|     job_id     |  TEXT   | Primary key for the job                                                            |
|     status     |  TEXT   | Current lifecycle state of the job: CREATED, RUNNING, SUCCEEDED, FAILED, CANCELLED |
|   created_at   |  TEXT   | UTC timestamp when the job record was created                                      |
|   started_at   |  TEXT   | UTC timestamp when processing began                                                |
|  finished_at   |  TEXT   | UTC timestamp when processing ended                                                |
| schema_version |  TEXT   | Request schema version used by the worker                                          |
|     product    |  TEXT   | Requested analysis product                                                         |
|    user_id     |  TEXT   | Application-level identifier of the user who owns the job                          |
|  options_json  |  TEXT   | JSON-serialized processing options                                                 |
|  request_json  |  TEXT   | Full JSON-serialized original job request                                          |
| artifacts_json |  TEXT   | JSON-serialized references to produced output artifacts                            |
|   stats_json   |  TEXT   | JSON-serialized summary statistics for the result                                  |
|  metadata_json |  TEXT   | JSON-serialized processing metadata                                                |
|  result_json   |  TEXT   | JSON-serialized final job result payload                                           |
| worker_version |  TEXT   | Version of the worker that processed the job                                       |
|    attempt     | INTEGER | Number of processing attempts                                                      |
|   error_code   |  TEXT   | Machine-readable failure code                                                      |
|  error_message |  TEXT   | Human-readable failure description                                                 |

Each row in the `jobs` table belongs to an application user through the `user_id` field.
This link is handled at the application level, since user records are managed by another service rather than inside the openEO SQLite database.

An index is defined on the `status` field to make job-state lookups more efficient.


## Resources

### References
#### Books:
- Newman, S., 2021, Building Microservices. O'Reilly.

#### Websites:
- https://openeo.org/
- https://www.eo4eu.eu/
- https://dataspace.copernicus.eu/
- https://mamba.readthedocs.io/en/latest/user\_guide/micromamba.html

### How AI was used:
ChatGPT and Claude Code were used for...
- debugging
- drafting code fixes and documentation 
- drafting resolutions for complex merge-conflicts 
- N.B. All suggestions were reviewed and tested before being committed to the repo's master branch 


