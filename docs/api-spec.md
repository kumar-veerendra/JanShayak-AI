# JanShayak AI - API Specification (v1)

Base URL: `/api/v1`

---

## 1. Health Check
- **Endpoint**: `GET /api/v1/health`
- **Description**: Verifies API availability, server health status, and version.
- **Headers**: `None`
- **Response**: `200 OK`
```json
{
  "success": true,
  "message": "JanShayak AI API is healthy and operational",
  "timestamp": "2026-09-08T15:55:00.000Z",
  "version": "1.0.0"
}
```

---

## 2. Submit Report (Upcoming Phase 2)
- **Endpoint**: `POST /api/v1/reports`
- **Description**: Creates and persists a new civic issue report.
- **Content-Type**: `multipart/form-data`
- **Payload Fields**:
  - `category` (required, string): One of `pothole`, `garbage`, `street_light`, `water_drainage`, `electric_hazard`, `construction_debris`, `stagnant_water`, `other`.
  - `latitude` (required, number): GPS latitude.
  - `longitude` (required, number): GPS longitude.
  - `image` (required, file): Photo proof (JPEG/PNG/WebP, max 5MB).
  - `description` (optional, string): Additional details.
  - `reporterName` (optional, string): Name of citizen (can be omitted for anonymity).
  - `reporterPhone` (optional, string): Phone number of citizen.
- **Response**: `201 Created`
```json
{
  "success": true,
  "message": "Report submitted successfully",
  "data": {
    "trackingId": "JS-2026-A8K2F9",
    "status": "submitted",
    "createdAt": "2026-09-08T16:00:00.000Z"
  }
}
```
