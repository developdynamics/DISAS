# DISAS — DD Internal Systems & Alignment System

DISAS (DD Internal System and Allignment Structure) is a tailored system for DD to track internal operations,
  client projects and also show individual capacity within the team to ensure efficiency.
It also houses the same function as the DD-HOMEBASE, only that DISAS is automated and has everything in-house.
For more in-depth details, "DD Internal Systems & Alignment Structure - Concept note/system design document" has 
  more information on the system.
DISAS is an Next.js web based application and a Tyescript using Drizzle ORM as the configuration for the backend.

## What's here

Whats here is the foundational UI for the whole system.
The system houses 3 Dashboards: 
    1.Admin Dashboard /dashboard     - S.admin and admins have access to this dashboard.
                                     - It holds most information on the lynchpins.
    2.Gendashboard    /gendashboard  - This is the common dashboard that all Lynchpins have access to.
                                     - However, it doesnt have all the information to have some privacy.
    3.Consultant dash /consultant    - This is the personal dashboard to every Lynchpin.
                                     - This holds the calender outputs and everything from every lynchpin.
                           

It also has a separate DEVELOPER'S PANEL, this is specifically for the developer to monitor the traffic, 
  errors/technical errors and server errors, and this will be heavily backed by SENTRY.

A lynchpin's profile is also available, this is the personal lynchpin profile for them to edit, add, remove
  the details from/to the profile.


## What's NOT here yet (by design)

Whats not here is the main backend system behind the UI and some more features.
The build progresses on a monthly style, so for more details find them in
  "DISAS (DD Internal Systems & Alignment) Developer’s Development Workplan".

## Getting started

```bash     
npm install                  # do this to make sure you have installed all dependencies within your environment
cp .env.example .env.local   # to fill in NeonDB, NextAuth, Resend, Sentry, R2 keys
npm run db:generate          # to generate SQL migrations from the schema
npm run db:migrate           # to apply them to your Neon database      (incase you need the directives)
npm run dev                  # ofc this is to run the build
```


