# Phase 1 Interface Contracts: Jahat Platform API Endpoints

**Feature**: `001-jahat-platform`  
**Status**: Completed  
**Artifact**: `specs/001-jahat-platform/contracts/api-endpoints.md`

All endpoints follow the base URL convention:
- **Core API**: `http://localhost:3001/api/v1`
- **AI Service**: `http://localhost:3002/ai/v1`

---

## 1. Authentication Endpoints (`/api/v1/auth`)

### 1.1 Send OTP SMS
- **Endpoint**: `POST /auth/send-otp`
- **Auth**: Public
- **Request Body**:
  ```json
  { "phoneNumber": "09123456789" }
  ```
- **Response (200 OK)**:
  ```json
  { "success": true, "data": { "sent": true, "expiresIn": 120 } }
  ```

### 1.2 Verify OTP SMS
- **Endpoint**: `POST /auth/verify-otp`
- **Auth**: Public
- **Request Body**:
  ```json
  { "phoneNumber": "09123456789", "code": "847291" }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOi...",
      "user": {
        "id": "usr_123",
        "phoneNumber": "09123456789",
        "role": "USER",
        "displayName": "علی رضایی"
      }
    }
  }
  ```

---

## 2. Courses, Lessons & Streaming (`/api/v1/courses`, `/api/v1/lessons`)

### 2.1 Get Course Syllabus
- **Endpoint**: `GET /courses/:id`
- **Auth**: Optional / Authenticated
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "crs_math7",
      "title": "ریاضی هفتم - آموزش مفهومی",
      "chapters": [
        {
          "id": "ch_1",
          "title": "فصل اول: راهبردهای حل مسئله",
          "orderIndex": 1,
          "lessons": [
            {
              "id": "les_101",
              "title": "درس اول: راهبرد رسم شکل",
              "orderIndex": 1,
              "durationSeconds": 720,
              "isFreePreview": true
            }
          ]
        }
      ]
    }
  }
  ```

### 2.2 Get Authenticated Lesson Stream URL
- **Endpoint**: `GET /lessons/:id/stream`
- **Auth**: Bearer Token (must have active enrollment or `isFreePreview: true`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "lessonId": "les_101",
      "streamUrl": "https://cdn.jahat.ir/hls/les_101/master.m3u8?token=xyz...",
      "savedPositionSeconds": 312,
      "isCompleted": false,
      "transcriptUrl": "https://cdn.jahat.ir/transcripts/les_101.vtt"
    }
  }
  ```

### 2.3 Ping Video Playback Timestamp
- **Endpoint**: `POST /progress/ping`
- **Auth**: Bearer Token
- **Request Body**:
  ```json
  {
    "lessonId": "les_101",
    "timestampSeconds": 327,
    "completed": false
  }
  ```
- **Response (200 OK)**:
  ```json
  { "success": true, "data": { "saved": true } }
  ```

---

## 3. Curriculum Roadmap & Cycle Validation (`/api/v1/courses/:id/roadmap`)

### 3.1 Get Course Visual Roadmap Graph
- **Endpoint**: `GET /courses/:id/roadmap`
- **Auth**: Authenticated Student or Admin
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "nodes": [
        { "id": "node_1", "title": "راهبرد رسم شکل", "type": "VIDEO_LESSON", "posX": 200, "posY": 100, "status": "COMPLETED" },
        { "id": "node_2", "title": "آزمون تشخیصی", "type": "QUIZ", "posX": 200, "posY": 220, "status": "AVAILABLE" }
      ],
      "edges": [
        { "id": "edge_1", "sourceNodeId": "node_1", "targetNodeId": "node_2" }
      ]
    }
  }
  ```

### 3.2 Update Roadmap Graph (Admin Visual Builder)
- **Endpoint**: `PUT /courses/:id/roadmap`
- **Auth**: Staff with `courses.access` or `ADMIN`
- **Request Body**:
  ```json
  {
    "nodes": [
      { "id": "node_1", "lessonId": "les_101", "title": "راهبرد رسم شکل", "type": "VIDEO_LESSON", "posX": 200, "posY": 100 },
      { "id": "node_2", "title": "آزمون تشخیصی", "type": "QUIZ", "posX": 200, "posY": 220 }
    ],
    "edges": [
      { "sourceNodeId": "node_1", "targetNodeId": "node_2" }
    ]
  }
  ```
- **Validation**:
  - Rejects circular dependencies with `400 BAD_REQUEST`:
    ```json
    { "success": false, "error": "CYCLIC_DEPENDENCY_DETECTED", "cycle": ["node_1", "node_2", "node_1"] }
    ```

---

## 4. Gamification & Boss Battle (`/api/v1/gamification`)

### 4.1 Get Student Gamification State
- **Endpoint**: `GET /gamification/state`
- **Auth**: Bearer Token
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "petName": "سیمرغ",
      "level": 4,
      "currentXp": 850,
      "xpToNextLevel": 1000,
      "gems": 35,
      "streakDays": 7,
      "unlockedSkills": ["fast_formula", "shield_boost"]
    }
  }
  ```

### 4.2 Submit Boss Battle Encounter Answers
- **Endpoint**: `POST /gamification/boss/battle`
- **Auth**: Bearer Token
- **Request Body**:
  ```json
  {
    "bossKey": "MATH_GOLEM",
    "answers": [
      { "questionId": "q_1", "answer": "4" },
      { "questionId": "q_2", "answer": "12" }
    ]
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "bossDefeated": true,
      "damageDealt": 100,
      "earnedXp": 500,
      "earnedGems": 10,
      "petLeveledUp": true,
      "newPetLevel": 5
    }
  }
  ```

---

## 5. AI Service Streaming Protocol (`/ai/v1/chat/stream`)

### 5.1 Real-Time AI Tutor Chat (SSE)
- **Endpoint**: `POST /ai/v1/chat/stream`
- **Headers**:
  ```http
  Accept: text/event-stream
  Authorization: Bearer <jwt>
  ```
- **Request Body**:
  ```json
  {
    "lessonId": "les_101",
    "message": "چرا در راهبرد رسم شکل، کسرها را با مستطیل نمایش می‌دهیم؟",
    "history": []
  }
  ```
- **Stream Output Frames**:
  ```text
  event: token
  data: {"content": "نمایش "}

  event: token
  data: {"content": "کسرها "}

  event: artifact
  data: {"type": "math-widget", "id": "art_10", "title": "نمودار هندسی کسر", "payload": "{\\"fraction\\": \\"3/4\\"}"}

  event: done
  data: {"finishReason": "stop", "tokens": 128}
  ```
