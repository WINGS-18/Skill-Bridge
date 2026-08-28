# SkillBridge - MVP

SkillBridge is an Academia-Industry Skill Matching Portal built as a 2-day MVP for SIH 26044. 

## How to Run
1. Install dependencies: `npm install`
2. Start the server: `node server.js`
3. Open http://localhost:3000 in your browser.

## End-to-End Demo Script
1. **Recruiter Login:** Enter "TechCorp" and select **Recruiter**.
2. **Post Internship:** Click "Post Internship". Create a new role (e.g., "Fullstack Developer") and set some required skills and weights. Click "Create Internship".
3. **Logout:** Click the Logout button in the top right.
4. **Student Login:** Enter "Asha" and select **Student**.
5. **Update Skills:** Go to "My Skills" and adjust sliders to simulate learning new skills. Click "Save Skills".
6. **Browse Internships:** Go to "Browse Internships". You will see the new internship listed along with others, complete with a computed Match %.
7. **Apply:** Click "Apply Now" on the internship you created.
8. **Logout:** Click Logout.
9. **Recruiter Login:** Login again as "TechCorp" (Recruiter).
10. **View Applicants:** Find the internship you created and click "View Applicants". You will see Asha listed and ranked by match %.
11. **Update Status:** Change the status dropdown from "Applied" to "Shortlisted".

This demonstrates the shared, transparent weighted-average matching function working across both views using a single JSON storage file!
