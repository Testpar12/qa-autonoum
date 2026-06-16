# Implementation Plan: Sentinel QA Platform Refinement

This plan outlines the final set of refinements requested for the Sentinel QA platform, focusing on role-based access control (RBAC), security, and premium UI polish.

---

## 1. 👥 Access Control & UI Refinements

### **A. Role-Based Permissions (RBAC)**
*   **Project Deletion**: Lock down the "Danger Zone" in `ProjectSettings.tsx`. Only `system_admin` and `pm` will see the Delete button.
*   **Team Actions**: Hide the "Actions" column in `TeamPage.tsx` for `developer` and `qa` roles (and potentially TLs if they shouldn't manage global users).
*   **Terminology**: Update "Add User" to "Add Member" and standardize across all views.

### **B. Profile & Security**
*   **Password Updates**: Add a secure "Change Password" section to the `ProfilePage.tsx` with validation for current vs. new password.

---

## 2. 🔍 Enhanced Discovery & Search

### **A. Dashboard/Project Search**
*   **Unified Search**: Ensure the search bar in `DashboardPage.tsx` and `ProjectsPage.tsx` filters projects by Name and URL in real-time.

### **B. Global Project Uniqueness**
*   **Logic**: Modify the `POST /api/projects` backend route.
*   **Normalization**: Strip `http/s`, `www`, and trailing slashes for comparisons.
*   **Friendly Error**: If a project for `abc.com` exists, return: `"This website project is already created. Please contact the project owner [Owner Name]"`.

---

## 3. 🤖 AI Testing Management

### **A. Super Toggle (Project Detail)**
*   **UI**: Add a high-visibility "AI Analysis" switch in the `ProjectSettings` modal or `ProjectDetailPage` header.
*   **Backend**: Update the `Project` model to support `aiTestingEnabled`.
*   **Integration**: Modify the test runner logic to skip Gemini audits if this toggle is disabled for the project.

---

## 4. ⚠️ Robust Error Handling

### **A. File Size Limits**
*   **Transparency**: Update the `BaselineUploader` and backend `baselines` route to catch `LIMIT_FILE_SIZE` errors and display a clear: `"File size is too big. Maximum allowed size is 10MB."` message instead of a generic 400 error.
*   **Console Cleanliness**: Ensure backend errors include specific reasons (e.g., "Invalid dimensions") that are bubbled up to the UI.

---

## 5. 🗺️ File Interaction Map

| Feature | Target File(s) |
| :--- | :--- |
| RBAC / Delete | `frontend/src/components/projects/ProjectSettings.tsx` |
| Team Actions | `frontend/src/pages/TeamPage.tsx` |
| Project Uniqueness | `backend/src/routes/projects.ts` |
| AI Toggle | `frontend/src/components/projects/ProjectSettings.tsx`, `backend/src/models/Project.ts` |
| Profile Password | `frontend/src/pages/ProfilePage.tsx`, `backend/src/routes/users.ts` |
| Error Messaging | `backend/src/routes/baselines.ts`, `frontend/src/components/baselines/BaselineUploader.tsx` |

---

## 🏁 Final Verification
Once implemented, we will verify:
1.  **Tester/Dev logout**: Ensure they can't delete projects.
2.  **Duplicate check**: Try creating `https://google.com` and then `http://google.com`.
3.  **AI Toggle**: Run a test with AI disabled and verify no Gemini cost/usage.
