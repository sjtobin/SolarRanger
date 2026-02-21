*This project has been created as part of the 42 curriculum by iverniho, jbeck, lworden, stobin, tthajan*

# Inception: SolarScout

## Description
SolarScout is a geospatial research and decision support platform for governments, investors and startups evaluating new solar power plants developments. By leveraging satellite data, it enables users to find optimal locations for building solar power infrastructure.

Using openEO's APIs, SolarScout retrieves, summarizes and analyzes solar radiation data in user-selected geopraphic areas. The platform transforms this data into heatmaps to optimize solar panel construction to match regional capacity and seasonal demand. Further development is under way to complement these insights with cross references to other data sets (land prices, grid proximity, transmission infrastructure, terrain and local/regional regulation to build a comprehensive economic and feasability analysis.


### Goal
The purpose of the project is to enable technical and non-technical stakholders in solar power projects to quickly assess whether a location is promising for development. It achieves these goals by...

* offering a user-friendly and intuitive interface for area selection and job submission
* fully automating data retrieval from openEO and spatiotemperal analysis
* providing understandable and usable outputs for feasability analyses and workflow planning

### Overview

#### Project Name: SolarScout

#### Key Features:
* Interactive map-based area-selection within Germany
* Parallel job submission to APIs with status polling retrieval of results
* Simplification of openEO API token creation and update
* Rendering of local/global radiation heatmap with legend
* Chat assistant (LLM interface)
* User management with teams and admins
* (TBD): Fully compliant with the WCAG accessibility standard
* Available in English, French and German

### MODULES
#### Major Modules
    ∗ Why you chose this module.
    ∗ What technical challenges it addresses.
    ∗ How it adds value to your project.
    ∗ Why it deserves Major module status (2 points).


#### Minor Modules
    ∗ Why you chose this module.
    ∗ What technical challenges it addresses.
    ∗ How it adds value to your project.
    ∗ Why it deserves Minor module status (1 point).



## Instructions

### Prerequisites
* Minimum hardware: 
    * 4 virtual processors, 
    * 12GB of RAM, 
    * 60GB of diskspace, 
* Modern Linux Host (e.g., Ubuntu Server 22.04)
* Up to date software packages (e.g., via `apt`): 
    * docker.io version >=29.2
    * make version >= 4.3
    * curl version >= 8.5
    * git version >= 2.43
* a .env file with appropriate format and contents must be accessible at `srcs/services/.env` (see `srcs/services/.env.example` for details)
* srcs/.secrets folder and files must be present after openEO refresh tokens have been bootstrapped, before full deployment
* Installers must have accounts at https://dataspace.copernicus.eu/ and https://eo4eu.eu/ in order obtain the necessary openEO API tokens during deployment. Account confirmation can take ~24 hours, so this should be done in advance of any planned deployment.

### Deployment
#### Operational Deployment (docker swarm)
To obtain the necessary openEO API tokens, the following make commands should be run from a shell at the project root before full deployment:

```bash
make stack-bootstrap-eo4u
make stack-bootstrap-cdse
```

Once the tokens have been stored, the project can be fully deployed:

```bash
make deploy 
```

The deployed services can be viewed as a group and their logs can be viewed individually with the following commands:

```bash
make stack-ps
make stack-logs SERVICE=name 
```

Type `make help` to see further related commands.

#### Developer Deployment (docker compose)
During development, developers may prefer to work with docker compose rather than docker swarm if making modifications and testing patches. The following constitutes a typical developer command sequence:

```bash
make build-fast
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
```


### Execution

[step-by-step instructions to run the project]


### User Stories & Usage Examples




## Team Information
* Ivan Vernihora
  Assigned role(s): PO, PM, Tech Lead, Developers, etc.
  Brief description of responsibilities

* Joschka Beck
  Assigned role(s): PO, PM, Tech Lead, Developers, etc.
  Brief description of responsibilities

* Leon Worden
  Assigned role(s): PO, PM, Tech Lead, Developers, etc.
  Brief description of responsibilities

* Stephen Tobin
  Assigned role(s): PO, PM, Tech Lead, Developers, etc.
  Brief description of responsibilities

* Thanakorn Thajan
  Assigned role(s): PO, PM, Tech Lead, Developers, etc.
  Brief description of responsibilities


## Project Management:
* How the team organized the work (task distribution, meetings, etc.).
* Tools used for project management (GitHub Issues, Trello, etc.).
* Communication channels used (Discord, Slack, etc.).


## Technical Stack:
* Frontend technologies and frameworks used.
* Backend technologies and frameworks used.
* Database system and why it was chosen.
* Any other significant technologies or libraries.
* Justification for major technical choices.



## Database Schema:
* Visual representation or description of the database structure.
* Tables/collections and their relationships.
* Key fields and data types.



## Database Schema:
* Visual representation or description of the database structure.
* Tables/collections and their relationships.
* Key fields and data types.



## Database Schema:
* Visual representation or description of the database structure.
* Tables/collections and their relationships.
* Key fields and data types.



## Individual Contributions:
* Detailed breakdown of what each team member contributed.
* Specific features, modules, or components implemented by each person.
* Any challenges faced and how they were overcome.



## Resources

### References


### How AI was used



