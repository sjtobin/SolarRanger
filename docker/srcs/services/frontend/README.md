# SolarScout Frontend

SolarScout is a web application for solar site assessment, helping users identify and evaluate potential areas for solar panel installation.

## Overview

This project serves as the frontend client for the SolarScout platform. It provides an interactive map for site selection, a dashboard for project management, and tools for team collaboration.

## Key Features

- **Interactive Map**: Select and analyze geographical areas (polygons) for solar potential.
- **Dashboard**: View project statistics, recent assessments, and quick actions.
- **Team Management**: Invite colleagues, manage roles (Admin/User), and track status.
- **Admin Tools**: Integrated user management to edit roles and manage team members directly.
- **Authentication**: Secure login and registration flows.

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **State Management**: Zustand
- **Maps**: Leaflet (react-leaflet)
- **Internationalization**: next-intl

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

- `src/app`: App Router pages and layouts
- `src/components`: Reusable UI components
- `src/lib`: Utility functions and mock services
- `src/stores`: Global state management
- `messages`: Translation files (en, de, fr)

## License

This project is part of the 42 Berlin curriculum.
