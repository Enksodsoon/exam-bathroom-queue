import type { Locale } from "./translations";

export type GuideRole = "all" | "controller" | "staff";

export interface GuideStep {
  num: number;
  color: string;
  action: string;
  detail: string;
}

export interface GuideSection {
  id: string;
  role: GuideRole;
  image: string;
  title: string;
  subtitle: string;
  steps: GuideStep[];
  tip?: string;
}

export interface GuideBundle {
  heroTitle: string;
  heroSubtitle: string;
  verifiedNote: string;
  allRoles: string;
  roleLabels: Record<GuideRole, string>;
  tipLabel: string;
  printBtn: string;
  sections: GuideSection[];
}

export const GUIDE_CONTENT: Record<Locale, GuideBundle> = {
  en: {
    heroTitle: "ExamQ User Manual",
    heroSubtitle:
      "Click-by-click visual guide for Exam Controllers and Row Proctors. Follow the numbered arrows on each screen.",
    verifiedNote:
      "Updated for ExamQ v0.2.0 · Responsive navigation, FIFO & invite safety",
    allRoles: "All",
    roleLabels: {
      all: "All Users",
      controller: "Controller",
      staff: "Staff Proctor",
    },
    tipLabel: "Exam-Day Tip",
    printBtn: "Print / Save PDF",
    sections: [
      {
        id: "home-onboarding",
        role: "all",
        image: "/guide/01-home.png",
        title: "1. Home Page & Onboarding",
        subtitle:
          "Start a new exam room as the Controller, or join an existing room as a Staff Proctor.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Click “ไทย” / “EN”",
            detail:
              "Switch the entire interface between English and Thai at any time. Your choice is saved automatically.",
          },
          {
            num: 2,
            color: "#0284c7",
            action: "Click the Moon / Sun icon",
            detail:
              "Toggle between Light Mode and Dark Mode (ideal for dimmed or bright exam halls).",
          },
          {
            num: 3,
            color: "#059669",
            action: "Controller: Click “Create”",
            detail:
              "Creates a brand-new exam session and opens your private Controller Dashboard. Your controller key is saved locally and stripped from the URL bar.",
          },
          {
            num: 4,
            color: "#2563eb",
            action: "Staff: Click “Scan QR code”",
            detail:
              "Opens a camera modal to scan the Controller’s QR code and jump straight into the room. Press Escape or Close to return focus cleanly.",
          },
          {
            num: 5,
            color: "#2563eb",
            action: "Staff: Paste full invite link",
            detail:
              "If camera access is unavailable, paste the full staff invite link (including the invite code) shared by the Controller. Bare room IDs without an invite code are rejected for privacy.",
          },
          {
            num: 6,
            color: "#2563eb",
            action: "Staff: Click “Join”",
            detail:
              "Opens the Staff Check-In screen for that exam session.",
          },
        ],
        tip: "Controllers should click Create once per exam hall. Staff proctors should only use Scan QR code or Join with the full invite link. Your session is saved automatically — if you leave or close the tab, reopen Home and tap Resume.",
      },
      {
        id: "controller-timer",
        role: "controller",
        image: "/guide/02-controller-timer.png",
        title: "2. Exam Timer & Request Blocks",
        subtitle:
          "Configure exam start time, duration, and automatic no-bathroom windows (default: first 30 min and last 20 min).",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Click “Timer” in the top bar (or “Set exam timer”)",
            detail:
              "Opens or closes the Exam Timer settings drawer. Press Escape or the close button to dismiss it.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Set “Start Time”",
            detail:
              "Pick the exact date and time the exam begins.",
          },
          {
            num: 3,
            color: "#059669",
            action: "Or click “Set Start = Now”",
            detail:
              "One-click shortcut to set the start time to the current clock time, alongside 90m / 120m / 180m presets.",
          },
          {
            num: 4,
            color: "#059669",
            action: "Enter “Duration (min)”",
            detail:
              "Total exam length in whole minutes (e.g., 120 for a 2-hour exam).",
          },
          {
            num: 5,
            color: "#d97706",
            action: "Adjust “Block first (minutes)” & “Block last (minutes)”",
            detail:
              "Sets how many minutes at the start (default 30) and end (default 20) block normal staff submissions. Set 0 for no block, or click “Reset to 30 / 20”.",
          },
          {
            num: 6,
            color: "#059669",
            action: "Click “Save Exam Config”",
            detail:
              "Applies the schedule immediately across all Controller and Staff devices and updates the live timeline bar.",
          },
        ],
        tip: "The live timeline bar turns amber during blocked windows and green when normal bathroom requests are open.",
      },
      {
        id: "controller-share",
        role: "controller",
        image: "/guide/03-controller-share.png",
        title: "3. Inviting Staff & Managing Links",
        subtitle:
          "Share a scannable QR code or invite link with row proctors, rotate links to revoke old invites, and view who is checked in.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Click “QR” in the top bar (or “Invite proctors”)",
            detail:
              "Opens the Share Staff Join panel with a live QR code and full invite URL.",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "Let proctors scan the QR code",
            detail:
              "Proctors point their phone camera (or ExamQ’s Home scanner) at this QR code to join without typing.",
          },
          {
            num: 3,
            color: "#059669",
            action: "Click “Copy”",
            detail:
              "Copies the Staff Join Link to your clipboard so you can send it via LINE, chat, or email.",
          },
          {
            num: 4,
            color: "#d97706",
            action: "Click “New Link” (Rotate Join Link)",
            detail:
              "Generates a fresh invite code and immediately revokes older staff links and tokens. Checked-in proctors are prompted to scan the new QR code.",
          },
          {
            num: 5,
            color: "#7c3aed",
            action: "Click “Enlarge QR” (or tap the QR code)",
            detail:
              "Opens a fullscreen high-contrast QR modal so proctors across the exam hall can scan from a distance. Press Escape or Close to exit.",
          },
        ],
        tip: "For invite confidentiality, staff browsers never receive or store the invite code after check-in — only the Controller can share or rotate the link.",
      },
      {
        id: "staff-join",
        role: "staff",
        image: "/guide/04-staff-join.png",
        title: "4. Staff Check-In",
        subtitle:
          "Proctors enter their row or hall label once so every queue request shows who submitted it.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Optional: Click “ไทย” / “EN”",
            detail:
              "Switch to your preferred language before or after joining.",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "Type your name or room (e.g., “Row A”)",
            detail:
              "This label appears beside every student you submit so the Controller knows which row the student is from.",
          },
          {
            num: 3,
            color: "#059669",
            action: "Click “Join”",
            detail:
              "Checks you into the exam room and saves your proctor session locally across page reloads.",
          },
        ],
        tip: "If a link is missing its invite code or the Controller rotated the link, ExamQ shows an amber notice with a “Scan QR on Home” button so you can rejoin cleanly.",
      },
      {
        id: "queue-submit",
        role: "staff",
        image: "/guide/05-queue-submit.png",
        title: "5. Submitting Students to the Queue",
        subtitle:
          "Proctors submit student numbers with gender separation, live jump summaries, and FIFO escort actions.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Check the Window Status badge",
            detail:
              "Shows “Open” (green) when normal requests are allowed, or an amber blocked status when outside the allowed window.",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "Enter “Student #”",
            detail:
              "Type the student’s seat or ID number (up to 32 characters). Duplicate active numbers are automatically blocked.",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "Select “Male” or “Female”",
            detail:
              "Assigns the student to the Male or Female queue column (1 Male and 1 Female may use the bathroom concurrently).",
          },
          {
            num: 4,
            color: "#059669",
            action: "Click “Submit”",
            detail:
              "Adds the student to the waiting queue and syncs immediately to the Controller and all other proctors.",
          },
          {
            num: 5,
            color: "#7c3aed",
            action: "Tap Male / Female Summary Cards & Escort Controls",
            detail:
              "See both Male and Female occupancy and Next-Up students side-by-side — tap either card to jump straight to that queue. Joined Staff can tap Enter (→) on the #1 Next-Up student, tap Mark Returned, and Undo their own recent Enter/Return (reordering and removing stay Controller-only).",
          },
        ],
      },
      {
        id: "controller-queue",
        role: "controller",
        image: "/guide/06-controller-queue.png",
        title: "6. Managing the Live Queue (Controller)",
        subtitle:
          "Admit students into the bathroom, mark returns to alert everyone, reorder waiting students, or use emergency overrides.",
        steps: [
          {
            num: 1,
            color: "#d97706",
            action: "Monitor “In Bathroom” occupancy",
            detail:
              "Shows the student currently inside the Male or Female bathroom (or “Vacant” when empty). Max 1 per gender.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Click “Mark Returned”",
            detail:
              "Marks the current student as back in their seat, frees the bathroom, and automatically fires a Next-Up alert to all devices.",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "Click the Enter (→) button",
            detail:
              "Sends a waiting student into the bathroom (blocked if that gender’s bathroom is already occupied). The #1 Next-Up row is highlighted for fast taps.",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "Click Move Up (↑) / Move Down (↓)",
            detail:
              "Reorders waiting students if an urgent case needs priority.",
          },
          {
            num: 5,
            color: "#dc2626",
            action: "Click the Trash icon (Remove)",
            detail:
              "Removes a waiting student from the queue (for example, if they no longer need to go).",
          },
          {
            num: 6,
            color: "#0284c7",
            action: "Quick Add, “Override” & “Add Student”",
            detail:
              "Controllers can add students directly at any time. Toggle “Override” during blocked windows to admit emergency cases, then click “Add Student”.",
          },
        ],
      },
      {
        id: "alerts-push",
        role: "all",
        image: "/guide/07-alerts-push.png",
        title: "7. Turn-Ready Alerts, Lock-Screen Push & Staff Switch",
        subtitle:
          "Alerts are quiet by default for exam halls: visual spotlight + gentle vibration in-tab, plus optional lock-screen Push notifications.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Watch the “NEXT · MALE / FEMALE” Banner",
            detail:
              "Appears automatically on all devices whenever a bathroom becomes vacant with a student waiting, paired with gentle vibration on supported phones (no loud automatic chime) and a “(1) Next” browser title badge.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Click “Acknowledge” (or “×” to dismiss locally)",
            detail:
              "Click “Acknowledge” to broadcast “Covered by [Your Name]” so other proctors know the student is being escorted. Click “×” only to hide the banner on your own screen.",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "Use the Mute Bell, Push Status Bar & “Keep Awake”",
            detail:
              "Click the Mute/Unmute bell to silence in-tab vibration/alerts. When Web Push is enabled on HTTPS, use the Push bell icon, check the “Push:” status badge, tap “Test lock-screen alert”, or toggle “Keep Awake” to keep your screen on.",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "Click your Staff Badge → “Confirm” to Switch Staff",
            detail:
              "Opens a “Switch staff?” confirmation bar so you cannot accidentally sign out. If you resumed without the invite link in the URL, it warns you that switching requires rescanning the Controller’s QR or invite link.",
          },
        ],
        tip: "On iPhone (iOS 16.4+), tap Share → Add to Home Screen, open ExamQ from the Home Screen icon, then enable Push and tap “Test lock-screen alert”. Tap “iPhone help” in the Push bar anytime for a quick reminder.",
      },
      {
        id: "reset-sync",
        role: "controller",
        image: "/guide/08-reset-sync.png",
        title: "8. Undo, CSV Export & Room Management",
        subtitle:
          "Undo accidental taps from the top bar, while CSV export and destructive room actions stay safely separated below the queues.",
        steps: [
          {
            num: 1,
            color: "#7c3aed",
            action: "Click “Undo” in the top bar",
            detail:
              "Reverts the latest Enter, Return, Remove, or Reorder action. Joined Staff also see “Undo” in their header for their own recent Enter/Return actions.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Scroll to Room Management → Click “Export CSV”",
            detail:
              "Downloads an Excel-ready UTF-8 CSV log (with formula-safe cells) containing exam settings, staff list, and each student’s queued/entered/returned timestamps and duration.",
          },
          {
            num: 3,
            color: "#dc2626",
            action: "Click “Clear Session” → “Confirm Clear” (or “Force Clear”)",
            detail:
              "Separated below the queues to avoid accidental taps. Clears queue entries between exam periods while keeping proctors connected; if someone is still in the bathroom, ExamQ lists them and requires “Force Clear”.",
          },
          {
            num: 4,
            color: "#0284c7",
            action: "Click “Guide” in the top utility strip (or footer)",
            detail:
              "Opens this bilingual manual from any screen in ExamQ, with role filters and a jump-to-section menu.",
          },
          {
            num: 5,
            color: "#e11d48",
            action: "Click “End Room” → “Confirm Delete”",
            detail:
              "Permanently deletes the exam room immediately when finished (rooms also auto-delete after 24 hours of inactivity).",
          },
        ],
        tip: "All exam rooms automatically expire and delete 24 hours after the last activity. Export your CSV log before clicking Clear Session or End Room.",
      },
      {
        id: "resume-session",
        role: "all",
        image: "/guide/09-resume-session.png",
        title: "9. Auto-Save & 1-Tap Resume",
        subtitle:
          "Never lose your exam room if you leave the page or close the browser tab — both Controller and Staff sessions save automatically.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Check your saved Role & Session ID",
            detail:
              "Displays whether you are Controller or Staff (with your row label) and the room code.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Click “Resume”",
            detail:
              "Jumps straight back into your active Controller Dashboard or Staff View without re-joining.",
          },
          {
            num: 3,
            color: "#dc2626",
            action: "Click “×” (Dismiss saved session)",
            detail:
              "Removes the shortcut from Home and clears the saved Controller key and Staff token for that room from browser storage — useful on shared devices.",
          },
        ],
        tip: "If a saved room has already expired or been deleted, opening it shows a “Session Not Found” screen with a “Back to Home” button and removes the stale shortcut automatically.",
      },
    ],
  },
  th: {
    heroTitle: "คู่มือการใช้งาน ExamQ",
    heroSubtitle:
      "คู่มือแนะนำการใช้งานแบบทีละคลิก พร้อมภาพหน้าจอและลูกศรชี้ตำแหน่งสำหรับผู้คุมสอบหลักและผู้ช่วยคุมสอบ",
    verifiedNote:
      "อัปเดตให้ตรงกับ ExamQ v0.2.0 · ปรับปรุงการนำทางทุกขนาดหน้าจอ คิว FIFO และความปลอดภัยลิงก์เชิญ",
    allRoles: "ทั้งหมด",
    roleLabels: {
      all: "ทุกบทบาท",
      controller: "ผู้คุมสอบหลัก (Controller)",
      staff: "ผู้ช่วยคุมสอบ (Staff)",
    },
    tipLabel: "คำแนะนำวันสอบ",
    printBtn: "พิมพ์ / บันทึก PDF",
    sections: [
      {
        id: "home-onboarding",
        role: "all",
        image: "/guide/01-home.png",
        title: "1. หน้าหลักและการเข้าใช้งาน",
        subtitle:
          "เริ่มห้องสอบใหม่ในฐานะผู้คุมสอบหลัก (Controller) หรือเข้าร่วมห้องสอบที่มีอยู่แล้วในฐานะผู้ช่วยคุมสอบ (Staff)",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "คลิก “ไทย” / “EN”",
            detail:
              "สลับภาษาของระบบระหว่างภาษาไทยและภาษาอังกฤษได้ตลอดเวลา ระบบจะจำค่าที่เลือกไว้ให้อัตโนมัติ",
          },
          {
            num: 2,
            color: "#0284c7",
            action: "คลิกไอคอนพระจันทร์ / พระอาทิตย์",
            detail:
              "สลับโหมดสว่าง (Light Mode) และโหมดมืด (Dark Mode) ให้เหมาะกับแสงในห้องสอบ",
          },
          {
            num: 3,
            color: "#059669",
            action: "ผู้คุมสอบหลัก: คลิก “สร้างห้อง” (Create)",
            detail:
              "สร้างห้องสอบใหม่และเปิดหน้าจัดการของผู้คุมสอบหลัก ระบบจะเก็บสิทธิ์ผู้คุมสอบไว้ในเบราว์เซอร์และซ่อนรหัสออกจากแถบ URL อัตโนมัติ",
          },
          {
            num: 4,
            color: "#2563eb",
            action: "ผู้ช่วย: คลิก “สแกน QR โค้ด”",
            detail:
              "เปิดหน้าต่างกล้องเพื่อสแกน QR โค้ดจากหน้าจอผู้คุมสอบหลักและเข้าสู่ห้องสอบทันที (กด Escape หรือปุ่มปิดเพื่อออก)",
          },
          {
            num: 5,
            color: "#2563eb",
            action: "ผู้ช่วย: วางลิงก์เชิญแบบเต็ม",
            detail:
              "หากไม่สามารถใช้กล้องได้ ให้วางลิงก์เชิญผู้ช่วยแบบเต็ม (ที่มีรหัสเชิญ) ที่ได้รับจากผู้คุมสอบหลัก ระบบจะไม่รับรหัสห้องเปล่าที่ไม่มีรหัสเชิญเพื่อความปลอดภัย",
          },
          {
            num: 6,
            color: "#2563eb",
            action: "ผู้ช่วย: คลิก “เข้าร่วม” (Join)",
            detail:
              "เข้าสู่หน้าลงชื่อผู้ช่วยคุมสอบของห้องนั้นๆ",
          },
        ],
        tip: "ผู้คุมสอบหลักควรกด “สร้างห้อง” เพียง 1 ครั้งต่อ 1 ห้องสอบ ส่วนผู้ช่วยคุมสอบให้ใช้ “สแกน QR โค้ด” หรือ “เข้าร่วม” ด้วยลิงก์เชิญแบบเต็มเท่านั้น ระบบจะบันทึกห้องสอบให้อัตโนมัติ หากปิดหน้าจอแล้วกลับมาหน้าหลักสามารถกด “เข้าห้องต่อ” ได้ทันที",
      },
      {
        id: "controller-timer",
        role: "controller",
        image: "/guide/02-controller-timer.png",
        title: "2. ตั้งเวลาสอบและช่วงงดขอเข้าห้องน้ำ",
        subtitle:
          "กำหนดเวลาเริ่มสอบ ระยะเวลาสอบ และช่วงงดขอเข้าห้องน้ำอัตโนมัติ (ค่าเริ่มต้น: ช่วงต้น 30 นาที และช่วงท้าย 20 นาที)",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "คลิก “เวลา” (Timer) บนแถบควบคุม (หรือ “ตั้งเวลาสอบ”)",
            detail:
              "เปิดหรือปิดหน้าต่างตั้งค่าเวลาสอบ สามารถกด Escape หรือปุ่มปิดเพื่อพับเก็บได้",
          },
          {
            num: 2,
            color: "#059669",
            action: "กำหนด “เวลาเริ่มสอบ”",
            detail:
              "เลือกวันและเวลาที่เริ่มทำการสอบ",
          },
          {
            num: 3,
            color: "#059669",
            action: "หรือคลิก “ตั้งเริ่ม = ตอนนี้”",
            detail:
              "ปุ่มลัดตั้งเวลาเริ่มสอบให้ตรงกับเวลาปัจจุบันทันที พร้อมปุ่มลัดระยะเวลา 90m / 120m / 180m",
          },
          {
            num: 4,
            color: "#059669",
            action: "กรอก “ระยะเวลา (นาที)”",
            detail:
              "ระยะเวลาสอบทั้งหมดเป็นจำนวนเต็มนาที (เช่น 120 สำหรับสอบ 2 ชั่วโมง)",
          },
          {
            num: 5,
            color: "#d97706",
            action: "ปรับ “งดช่วงต้น (นาที)” และ “งดช่วงท้าย (นาที)”",
            detail:
              "กำหนดจำนวนนาทีแรก (ค่าเริ่มต้น 30) และนาทีสุดท้าย (ค่าเริ่มต้น 20) ที่งดรับคิวปกติ หากใส่ 0 คือไม่งด หรือกด “คืนค่า 30 / 20”",
          },
          {
            num: 6,
            color: "#059669",
            action: "คลิก “บันทึกเวลาสอบ”",
            detail:
              "บันทึกการตั้งค่าและซิงค์ไปยังทุกอุปกรณ์ทันที พร้อมอัปเดตแถบไทม์ไลน์สด",
          },
        ],
        tip: "แถบไทม์ไลน์จะแสดงสีเหลืองอำพันในช่วงงดขอเข้าห้องน้ำ และเปลี่ยนเป็นสีเขียวเมื่อเปิดรับคิวปกติ",
      },
      {
        id: "controller-share",
        role: "controller",
        image: "/guide/03-controller-share.png",
        title: "3. เชิญผู้ช่วยคุมสอบและจัดการลิงก์",
        subtitle:
          "แชร์ QR โค้ดหรือลิงก์ให้ผู้ช่วยคุมสอบ เปลี่ยนลิงก์ใหม่เพื่อยกเลิกสิทธิ์เก่า และตรวจสอบรายชื่อผู้ช่วยที่เข้าห้องแล้ว",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "คลิก “QR” บนแถบควบคุม (หรือ “เชิญผู้ช่วย”)",
            detail:
              "เปิดการ์ดแชร์ลิงก์และ QR โค้ดสำหรับผู้ช่วยคุมสอบ",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "ให้ผู้ช่วยสแกน QR โค้ด",
            detail:
              "ผู้ช่วยใช้กล้องมือถือหรือปุ่มสแกนหน้าหลักสแกน QR โค้ดนี้เพื่อเข้าห้องสอบได้ทันทีโดยไม่ต้องพิมพ์ลิงก์",
          },
          {
            num: 3,
            color: "#059669",
            action: "คลิก “คัดลอก” (Copy)",
            detail:
              "คัดลอกลิงก์เชิญลงคลิปบอร์ดเพื่อส่งต่อทาง LINE หรือแชทกลุ่มคุมสอบ",
          },
          {
            num: 4,
            color: "#d97706",
            action: "คลิก “ลิงก์ใหม่” (เปลี่ยนลิงก์เชิญใหม่)",
            detail:
              "สร้างรหัสเชิญใหม่และยกเลิกลิงก์รวมถึงสิทธิ์ผู้ช่วยเดิมทันที ผู้ช่วยที่อยู่ในห้องจะได้รับแจ้งเตือนให้สแกน QR ใหม่",
          },
          {
            num: 5,
            color: "#7c3aed",
            action: "คลิก “ขยาย QR” (หรือแตะที่รูป QR)",
            detail:
              "เปิดหน้าต่าง QR ขนาดใหญ่เต็มตาเพื่อให้ผู้ช่วยที่อยู่ไกลสามารถสแกนได้สะดวก กด Escape หรือปุ่มปิดเพื่อออก",
          },
        ],
        tip: "เพื่อป้องกันการส่งต่อลิงก์โดยไม่ได้รับอนุญาต เบราว์เซอร์ของผู้ช่วยจะไม่เก็บรหัสเชิญไว้ มีเพียงผู้คุมสอบหลักที่แชร์หรือเปลี่ยนลิงก์ใหม่ได้",
      },
      {
        id: "staff-join",
        role: "staff",
        image: "/guide/04-staff-join.png",
        title: "4. การลงชื่อเข้าห้องของผู้ช่วยคุมสอบ",
        subtitle:
          "ผู้ช่วยคุมสอบกรอกชื่อหรือตำแหน่งแถวของตนเองเพียงครั้งเดียว เพื่อให้ทุกคิวที่ส่งระบุที่มาได้ชัดเจน",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "เลือกภาษา “ไทย” / “EN” (ถ้าต้องการ)",
            detail:
              "สามารถสลับภาษาได้ทั้งก่อนและหลังเข้าห้องสอบ",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "กรอก “ชื่อหรือห้องสอบของคุณ” (เช่น “แถว A”)",
            detail:
              "ชื่อนี้จะแสดงกำกับอยู่ใต้เลขประจำตัวผู้เข้าสอบทุกครั้งที่คุณส่งคิวเข้าสู่ระบบ",
          },
          {
            num: 3,
            color: "#059669",
            action: "คลิก “เข้าร่วม” (Join)",
            detail:
              "ยืนยันตัวตนเข้าสู่ห้องสอบ ระบบจะจำสถานะไว้แม้รีเฟรชหน้าจอ",
          },
        ],
        tip: "หากลิงก์ไม่มีรหัสเชิญหรือผู้คุมสอบหลักเปลี่ยนลิงก์ใหม่ ระบบจะแสดงข้อความแจ้งเตือนพร้อมปุ่ม “ไปหน้าหลักเพื่อสแกน QR” เพื่อให้กลับเข้าห้องได้สะดวก",
      },
      {
        id: "queue-submit",
        role: "staff",
        image: "/guide/05-queue-submit.png",
        title: "5. การส่งคำขอเข้าคิวห้องน้ำ",
        subtitle:
          "ผู้ช่วยคุมสอบกรอกเลขประจำตัวผู้เข้าสอบและเลือกเพศ พร้อมแถบสรุปแบบแตะข้ามคิวและปุ่มพาเข้าห้องน้ำตามลำดับ FIFO",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "ดูป้ายสถานะเวลาสอบ",
            detail:
              "สีเขียวคือเปิดรับคิวปกติ หากเป็นสีเหลืองอำพันแสดงว่าอยู่ในช่วงงดขอเข้าห้องน้ำ",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "กรอก “เลขประจำตัวผู้เข้าสอบ”",
            detail:
              "พิมพ์เลขที่ผู้เข้าสอบ (สูงสุด 32 ตัวอักษร) ระบบจะป้องกันไม่ให้ส่งเลขที่ยังอยู่ในคิวซ้ำ",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "เลือก “ชาย” หรือ “หญิง”",
            detail:
              "แยกคิวชายและหญิงอิสระจากกัน (เข้าห้องน้ำได้พร้อมกันสูงสุดเพศละ 1 คน)",
          },
          {
            num: 4,
            color: "#059669",
            action: "คลิก “ส่งเข้าคิว” (Submit)",
            detail:
              "เพิ่มผู้เข้าสอบเข้าสู่คิวรอและซิงค์ไปยังหน้าจอผู้คุมสอบหลักและผู้ช่วยทุกคนทันที",
          },
          {
            num: 5,
            color: "#7c3aed",
            action: "แตะแถบสรุปคิวชาย-หญิง + ปุ่มพาเข้าห้องน้ำตามลำดับ FIFO",
            detail:
              "เห็นสถานะห้องน้ำชายและหญิงพร้อมคิวถัดไปคู่กัน และแตะการ์ดเพื่อเลื่อนไปยังคิวนั้นทันที ผู้ช่วยสามารถกดเข้าห้องน้ำ (→) ได้เฉพาะคิวลำดับที่ 1 (“คิวถัดไป”) กด “กลับแล้ว” และกด “ย้อนกลับ” รายการล่าสุดของตนเองได้ (การย้ายลำดับและลบคิวสงวนสิทธิ์เฉพาะผู้คุมสอบหลัก)",
          },
        ],
      },
      {
        id: "controller-queue",
        role: "controller",
        image: "/guide/06-controller-queue.png",
        title: "6. การจัดการคิวสด (ผู้คุมห้อง)",
        subtitle:
          "กดให้ผู้เข้าสอบเข้าห้องน้ำ กดรับกลับเพื่อแจ้งเตือนคิวถัดไป จัดลำดับคิว หรือเพิ่มคิวกรณีฉุกเฉิน",
        steps: [
          {
            num: 1,
            color: "#d97706",
            action: "ดูช่อง “กำลังเข้าห้องน้ำ”",
            detail:
              "แสดงเลขประจำตัวผู้เข้าสอบที่อยู่ในห้องน้ำชาย/หญิงขณะนั้น หรือแสดง “ว่าง” เมื่อไม่มีคนเข้า",
          },
          {
            num: 2,
            color: "#059669",
            action: "คลิก “กลับแล้ว” (Mark Returned)",
            detail:
              "บันทึกว่าผู้เข้าสอบกลับเข้าห้องสอบแล้ว ทำให้ห้องน้ำว่าง และส่งแจ้งเตือน “คิวถัดไป” ไปยังทุกเครื่องทันที",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "คลิกปุ่มเข้าห้องน้ำ (→)",
            detail:
              "เรียกผู้เข้าสอบที่รอคิวอยู่ให้เข้าห้องน้ำ (กดได้เมื่อห้องน้ำของเพศนั้นว่างอยู่เท่านั้น) โดยคิวลำดับที่ 1 จะถูกเน้นเด่นให้กดได้เร็ว",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "คลิกเลื่อนขึ้น (↑) / เลื่อนลง (↓)",
            detail:
              "ปรับลำดับคิวรอได้ทันทีเมื่อมีกรณีเร่งด่วน",
          },
          {
            num: 5,
            color: "#dc2626",
            action: "คลิกไอคอนถังขยะ (นำออก)",
            detail:
              "ลบผู้เข้าสอบออกจากคิวรอ (เช่น กรณีผู้เข้าสอบเปลี่ยนใจไม่เข้าห้องน้ำแล้ว)",
          },
          {
            num: 6,
            color: "#0284c7",
            action: "เพิ่มด่วน “กรณีพิเศษ” (Override) และ “เพิ่มเข้าคิว”",
            detail:
              "ผู้คุมสอบหลักสามารถเพิ่มผู้เข้าสอบได้ตลอดเวลา เปิดสวิตช์ “กรณีพิเศษ” ในช่วงงดปกติเพื่ออนุญาตกรณีฉุกเฉิน แล้วกด “เพิ่มเข้าคิว”",
          },
        ],
      },
      {
        id: "alerts-push",
        role: "all",
        image: "/guide/07-alerts-push.png",
        title: "7. การแจ้งเตือนคิวถัดไป แจ้งเตือนหน้าจอล็อก และการเปลี่ยนผู้ช่วย",
        subtitle:
          "ออกแบบให้เงียบเหมาะกับห้องสอบเป็นค่าเริ่มต้น: แสดงแถบเด่นพร้อมสั่นเบาๆ ในแท็บ และเปิด Push หน้าจอล็อกเพิ่มได้",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "แถบแจ้งเตือน “คิวถัดไป · ชาย / หญิง”",
            detail:
              "แสดงขึ้นอัตโนมัติทุกเครื่องเมื่อห้องน้ำว่างและมีคิวรอ พร้อมสั่นเบาๆ บนมือถือที่รองรับ (ไม่ส่งเสียงดังรบกวนห้องสอบอัตโนมัติ) และแสดงตัวเลข “(1) Next” บนชื่อแท็บ",
          },
          {
            num: 2,
            color: "#059669",
            action: "คลิก “รับทราบ” (หรือ “×” เพื่อปิดเฉพาะเครื่องนี้)",
            detail:
              "กด “รับทราบ” เพื่อประกาศ “รับเรื่องโดย [ชื่อของคุณ]” ให้ผู้ช่วยทุกคนเห็นตรงกัน ส่วนปุ่ม “×” ใช้ซ่อนแถบเฉพาะหน้าจอเครื่องของคุณเท่านั้น",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "ใช้ปุ่มกระดิ่งปิดเสียง แถบสถานะแจ้งเตือน และ “กันจอดับ”",
            detail:
              "กดกระดิ่งปิด/เปิดเสียงเพื่อคุมการสั่นและแจ้งเตือนในแท็บ หากเปิดใช้ Web Push บน HTTPS จะมีปุ่มกระดิ่ง Push ป้ายสถานะ “แจ้งเตือน:” ปุ่ม “ทดสอบแจ้งเตือนหน้าจอล็อก” และปุ่ม “กันจอดับ”",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "คลิกป้ายชื่อผู้ช่วย → “ยืนยัน” เพื่อเปลี่ยนผู้ช่วย",
            detail:
              "ระบบจะแสดงแถบยืนยัน “เปลี่ยนผู้ช่วย?” เพื่อป้องกันการกดหลุดโดยไม่ได้ตั้งใจ และเตือนชัดเจนหากเครื่องนั้นต้องสแกน QR หรือใช้ลิงก์เชิญเพื่อกลับเข้าห้องใหม่",
          },
        ],
        tip: "สำหรับ iPhone (iOS 16.4 ขึ้นไป): กด แชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิด ExamQ จากไอคอนบนหน้าจอโฮมก่อนเปิดแจ้งเตือนและกด “ทดสอบแจ้งเตือนหน้าจอล็อก” (ดูคำแนะนำซ้ำได้จากปุ่ม “วิธีตั้งค่า iPhone”)",
      },
      {
        id: "reset-sync",
        role: "controller",
        image: "/guide/08-reset-sync.png",
        title: "8. ย้อนกลับ (Undo), ส่งออก CSV และจัดการห้องสอบ",
        subtitle:
          "ปุ่มย้อนกลับอยู่บนแถบควบคุมด้านบน ส่วนการส่งออก CSV และการล้าง/ปิดห้องแยกไว้อย่างปลอดภัยในส่วนจัดการห้องสอบด้านล่าง",
        steps: [
          {
            num: 1,
            color: "#7c3aed",
            action: "คลิก “ย้อนกลับ” (Undo) บนแถบควบคุมด้านบน",
            detail:
              "ย้อนกลับการกดเข้า ออก ลบ หรือจัดลำดับคิวล่าสุดได้ทันที (ผู้ช่วยจะเห็นปุ่ม “ย้อนกลับ” บนแถบของตนเมื่อเพิ่งกดเข้า/ออกด้วยเช่นกัน)",
          },
          {
            num: 2,
            color: "#059669",
            action: "เลื่อนลงส่วนจัดการห้องสอบ → คลิก “ส่งออก CSV”",
            detail:
              "ดาวน์โหลดไฟล์ CSV (UTF-8 รองรับภาษาไทยใน Excel และป้องกันสูตรอันตราย) พร้อมเวลาสอบ รายชื่อผู้ช่วย และบันทึกเวลาเข้า-ออกของทุกคน",
          },
          {
            num: 3,
            color: "#dc2626",
            action: "คลิก “ล้างข้อมูลคิว” → “ยืนยันล้างคิว” (หรือ “บังคับล้าง”)",
            detail:
              "แยกไว้ด้านล่างคิวเพื่อป้องกันการกดพลาด ใช้ล้างคิวสำหรับสอบวิชาถัดไปโดยผู้ช่วยยังอยู่ในห้องเดิม หากยังมีคนอยู่ในห้องน้ำระบบจะแสดงชื่อและให้กด “บังคับล้าง”",
          },
          {
            num: 4,
            color: "#0284c7",
            action: "คลิก “คู่มือ” (Guide) บนแถบด้านบนสุด (หรือท้ายหน้า)",
            detail:
              "เปิดคู่มือการใช้งาน 2 ภาษานี้ได้จากทุกหน้า พร้อมตัวกรองบทบาทและเมนูข้ามหัวข้อ",
          },
          {
            num: 5,
            color: "#e11d48",
            action: "คลิก “ปิดห้อง” → “ยืนยันลบห้อง”",
            detail:
              "ลบห้องสอบออกจากระบบทันทีเมื่อสอบเสร็จ (และระบบจะลบให้อัตโนมัติหลังไม่มีการใช้งานครบ 24 ชม.)",
          },
        ],
        tip: "ทุกห้องสอบจะหมดอายุและถูกลบอัตโนมัติหลังไม่มีการใช้งานครบ 24 ชั่วโมง แนะนำให้กด “ส่งออก CSV” เก็บไว้ก่อนกดล้างข้อมูลคิวหรือปิดห้อง",
      },
      {
        id: "resume-session",
        role: "all",
        image: "/guide/09-resume-session.png",
        title: "9. บันทึกห้องสอบอัตโนมัติและเข้าห้องต่อใน 1 คลิก",
        subtitle:
          "ไม่ต้องกังวลหากเผลอปิดแท็บหรือออกจากหน้าสอบ ทั้งผู้คุมสอบหลักและผู้ช่วยจะถูกบันทึกสิทธิ์ไว้ให้อัตโนมัติ",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "ตรวจสอบบทบาทและรหัสห้องที่บันทึกไว้",
            detail:
              "แสดงสถานะว่าเป็นผู้คุมสอบหลัก (Controller) หรือผู้ช่วย (Staff พร้อมชื่อแถว) และรหัสห้องสอบ",
          },
          {
            num: 2,
            color: "#059669",
            action: "คลิก “เข้าห้องต่อ” (Resume)",
            detail:
              "กลับเข้าสู่หน้าจัดการคิวเดิมได้ทันทีโดยไม่ต้องกรอกชื่อหรือสแกน QR ใหม่",
          },
          {
            num: 3,
            color: "#dc2626",
            action: "คลิก “×” (ลบรายการห้องสอบที่บันทึกไว้)",
            detail:
              "ลบทางลัดออกจากหน้าหลักพร้อมล้างสิทธิ์ผู้คุมสอบและโทเคนผู้ช่วยของห้องนั้นออกจากเบราว์เซอร์ทันที เหมาะสำหรับเครื่องที่ใช้ร่วมกัน",
          },
        ],
        tip: "หากห้องที่บันทึกไว้หมดอายุหรือถูกลบไปแล้ว หน้าเว็บจะแสดงข้อความ “ไม่พบห้องสอบ” พร้อมปุ่ม “หน้าหลัก” และลบทางลัดเก่าออกให้อัตโนมัติ",
      },
    ],
  },
};
