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
      "Visual step-by-step guide for Exam Controllers and Proctors.",
    verifiedNote:
      "Verified for ExamQ v0.3.2 · Live hall pulse, open room cards, บส. 06 Excel & CSV export, room-code delete & shared queue controls",
    allRoles: "All",
    roleLabels: {
      all: "All",
      controller: "Controller",
      staff: "Member",
    },
    tipLabel: "Tip",
    printBtn: "Print / PDF",
    sections: [
      {
        id: "home-onboarding",
        role: "all",
        image: "/guide/01-home.png",
        title: "1. Home & Open Exam Rooms",
        subtitle:
          "See every open test room live, enter a 6-character code, scan a QR code, or create a new room.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Switch Language (“ไทย” / “EN”) & Theme",
            detail:
              "Toggle English/Thai and Light/Dark mode from the top-right bar.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Controller: Tap “New Room”",
            detail:
              "Creates a room with a permanent 6-character code and opens the 2-step Setup Wizard.",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "Enter a 6-character room code or tap Scan QR",
            detail:
              "Type the 6-character room code (auto-uppercase) or tap the QR icon to scan the Controller’s screen.",
          },
          {
            num: 4,
            color: "#059669",
            action: "Or tap “Join” / “Open” in Open Rooms",
            detail:
              "The Open Rooms directory refreshes every 5 seconds with live status, M/F counts, and 1-tap entry.",
          },
        ],
        tip: "Your own created rooms display a green “Host” badge so you can return to them in one tap.",
      },
      {
        id: "controller-timer",
        role: "controller",
        image: "/guide/02-controller-timer.png",
        title: "2. Room Setup · Step 1 (Name & Schedule)",
        subtitle:
          "New rooms open a focused setup screen before monitoring begins.",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "Enter an optional Room Name",
            detail:
              "Name the hall (e.g., “Hall 302 · Anatomy”). If blank, ExamQ displays “Room <CODE>”.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Pick Date, Start Time (or “Now”) & End Time",
            detail:
              "Separate Date and Time fields stay synced with Duration — changing End Time updates Duration and vice versa.",
          },
          {
            num: 3,
            color: "#059669",
            action: "Drag the Duration slider or tap 60m / 90m / 120m / 180m",
            detail:
              "Adjust exam length with the slider, quick presets, or exact minute box.",
          },
          {
            num: 4,
            color: "#d97706",
            action: "Adjust No-Toilet Start & End sliders",
            detail:
              "Drag either band (default 30m start / 20m end) and watch the live timeline bar update immediately.",
          },
          {
            num: 5,
            color: "#059669",
            action: "Tap “Continue”",
            detail:
              "Saves the room name and schedule together and advances to Step 2 (Share).",
          },
        ],
        tip: "You can reopen the same Schedule editor anytime later from the Sliders icon in the monitoring header.",
      },
      {
        id: "controller-share",
        role: "controller",
        image: "/guide/03-controller-share.png",
        title: "3. Room Setup · Step 2 (QR & 6-Char Code)",
        subtitle:
          "Share a large scannable QR code and readable 6-character code — no messy raw URLs.",
        steps: [
          {
            num: 1,
            color: "#2563eb",
            action: "Show the QR code (tap to enlarge)",
            detail:
              "Proctors scan directly with their phone camera or the Home QR scanner.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Read or Copy the 6-character code",
            detail:
              "Formatted clearly (e.g., K7P · 9M2) with a 1-tap Copy button.",
          },
          {
            num: 3,
            color: "#7c3aed",
            action: "Watch live member count & tap “Start Monitoring”",
            detail:
              "Enter the live monitoring screen whenever ready; tap the QR icon in the header to reopen Share later.",
          },
        ],
      },
      {
        id: "staff-join",
        role: "staff",
        image: "/guide/04-staff-join.png",
        title: "4. Ask Name Once, Remember Forever",
        subtitle:
          "First-time visitors enter their name once; every future room, reload, or screen-lock reopen joins automatically.",
        steps: [
          {
            num: 1,
            color: "#2563eb",
            action: "Type your name or row (first visit only)",
            detail:
              "Saved persistently across local storage, 30-day cookie, and IndexedDB on your device.",
          },
          {
            num: 2,
            color: "#059669",
            action: "Tap “Continue”",
            detail:
              "Joins the room immediately. Next time you tap any open room or unlock your phone, ExamQ auto-joins without asking again.",
          },
        ],
        tip: "Need to change your row label later? Tap your name with the pencil icon in the room header.",
      },
      {
        id: "queue-submit",
        role: "staff",
        image: "/guide/05-queue-submit.png",
        title: "5. Pre-Register Anytime & Dual Queue Summary",
        subtitle:
          "Both Controllers and Members can add students at any time — even during no-toilet periods.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Check the Window Status & Live Timeline",
            detail:
              "Shows green “Open” during normal bathroom hours, or amber during no-toilet periods.",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "Select Male (♂) or Female (♀) & enter Student #",
            detail:
              "Type the seat or student ID and tap “Add” — works even before the window opens (shows a non-blocking “Not bathroom time yet — added to queue” notice).",
          },
          {
            num: 3,
            color: "#7c3aed",
            action: "Scan the Male / Female Summary Strip",
            detail:
              "See who is currently out, who is Next, and waiting counts at a glance; tap either card to jump to that column.",
          },
        ],
      },
      {
        id: "controller-queue",
        role: "all",
        image: "/guide/06-controller-queue.png",
        title: "6. Shared Queue Controls & Controller Reorder",
        subtitle:
          "Every Member and Controller can mark Go, Back, Edit, and Cancel; Reorder stays Controller-only.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Tap “Go” (→) to send a student to the bathroom",
            detail:
              "Sends the student in immediately when Open. During no-toilet periods, tapping Go asks for a quick confirmation (“Not bathroom time yet — Confirm Go”).",
          },
          {
            num: 2,
            color: "#059669",
            action: "Tap “Back” (✓) when the student returns",
            detail:
              "Frees the bathroom and triggers the Next-Up alert on all connected devices. Students can visit again unlimited times (marked with a subtle ×2 / ×3 repeat badge).",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "Tap Edit (pencil) or Cancel (×)",
            detail:
              "Fix a typo in Student # or switch Male/Female inline, or cancel a waiting request.",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "Controller only: Move Up (↑) / Move Down (↓)",
            detail:
              "Only the room Controller sees reorder arrows to reprioritize waiting students.",
          },
        ],
      },
      {
        id: "alerts-push",
        role: "all",
        image: "/guide/07-alerts-push.png",
        title: "7. Quiet Auto-ON Notifications & Bell Menu",
        subtitle:
          "Notifications turn ON automatically without extra setup — banner + vibration only by default for quiet exam halls.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Next-Up Spotlight Banner & “Ack”",
            detail:
              "Appears automatically whenever a bathroom frees up with someone waiting. Tap “Ack” to let everyone know you’re escorting them.",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "Tap the Bell icon to open Notification Settings",
            detail:
              "Mute/unmute banner & vibration, toggle optional Sound chime (off by default), or send a Test push when Web Push is active.",
          },
        ],
        tip: "On iPhone (iOS 16.4+), tap Share → Add to Home Screen and open ExamQ from your Home Screen to receive lock-screen push alerts. Wake Lock is no longer needed.",
      },
      {
        id: "reset-sync",
        role: "controller",
        image: "/guide/08-reset-sync.png",
        title: "8. Undo, Room Rename, Export Excel (บส. 06) / CSV & Room Controls",
        subtitle:
          "Quick header tools for Undo and Room Name, plus บส. 06 Excel/CSV export and safe room controls below the queues.",
        steps: [
          {
            num: 1,
            color: "#7c3aed",
            action: "Tap Undo (↩) in the header",
            detail:
              "Reverts the latest Go, Back, Edit, Cancel, or Reorder action.",
          },
          {
            num: 2,
            color: "#0284c7",
            action: "Tap the Pencil icon beside the Room Name",
            detail:
              "Rename the exam room inline anytime — updates immediately on Home and all connected screens.",
          },
          {
            num: 3,
            color: "#059669",
            action: "Tap “Export Excel (บส. 06)” or “CSV” below the queues",
            detail:
              "Available to both Controller and Members. Downloads a two-tab A4 portrait บส. 06 workbook (23 rows/page + full Detail log in UTC+07:00) or raw UTF-8 CSV.",
          },
          {
            num: 4,
            color: "#dc2626",
            action: "“Clear Queue” & “End Room” (plus code-confirmed delete)",
            detail:
              "Separated at the bottom to prevent accidental taps. If the host loses access, any Member or Home user can delete an orphaned room by typing its 6-character code.",
          },
        ],
        tip: "Export Excel (บส. 06) before clearing or ending a room. Inactive rooms auto-delete after 72 hours.",
      },
      {
        id: "resume-session",
        role: "all",
        image: "/guide/09-resume-session.png",
        title: "9. Returning to Open Rooms & Shared Devices",
        subtitle:
          "Reopen any active room from Home in one tap, or clear saved access on shared devices.",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "Look for the green “Host” badge & tap “Open”",
            detail:
              "Rooms you created stay highlighted so you can jump straight back into Controller mode.",
          },
          {
            num: 2,
            color: "#dc2626",
            action: "Tap “×” on a room row to forget local access",
            detail:
              "Clears your saved Controller key and Staff token for that room from the browser (useful on shared hall tablets).",
          },
        ],
      },
    ],
  },
  th: {
    heroTitle: "คู่มือการใช้งาน ExamQ",
    heroSubtitle:
      "คู่มือการใช้งานแบบกระชับพร้อมภาพประกอบสำหรับผู้คุมสอบหลักและผู้ช่วยคุมสอบ",
    verifiedNote:
      "อัปเดตให้ตรงกับ ExamQ v0.3.2 · นาฬิกาห้องสอบสด การ์ดห้องเปิด ส่งออก Excel (บส. 06) / CSV ลบห้องด้วยรหัส 6 หลัก และจัดการคิวร่วมกัน",
    allRoles: "ทั้งหมด",
    roleLabels: {
      all: "ทั้งหมด",
      controller: "ผู้คุมหลัก",
      staff: "ผู้ช่วย",
    },
    tipLabel: "คำแนะนำ",
    printBtn: "พิมพ์ / PDF",
    sections: [
      {
        id: "home-onboarding",
        role: "all",
        image: "/guide/01-home.png",
        title: "1. หน้าหลักและรายการห้องสอบที่เปิดอยู่",
        subtitle:
          "ดูห้องสอบที่เปิดอยู่ทั้งหมดแบบสด ใส่รหัสห้อง 6 หลัก สแกน QR หรือสร้างห้องใหม่ได้ทันที",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "สลับภาษา (“ไทย” / “EN”) และโหมดมืด/สว่าง",
            detail: "เลือกภาษาและธีมที่มุมขวาบนได้ตลอดเวลา",
          },
          {
            num: 2,
            color: "#059669",
            action: "ผู้คุมหลัก: แตะ “สร้างห้อง”",
            detail:
              "สร้างห้องสอบพร้อมรหัส 6 หลักถาวร และเปิดหน้าตั้งค่า 2 ขั้นตอน",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "พิมพ์รหัสห้อง 6 หลัก หรือแตะไอคอนสแกน QR",
            detail:
              "พิมพ์รหัส 6 ตัวอักษร (แปลงเป็นตัวพิมพ์ใหญ่อัตโนมัติ) หรือแตะปุ่ม QR เพื่อสแกนจากหน้าจอผู้คุมหลัก",
          },
          {
            num: 4,
            color: "#059669",
            action: "หรือแตะ “เข้าห้อง” / “เปิด” จากรายการห้องที่เปิดอยู่",
            detail:
              "รายการห้องรีเฟรชอัตโนมัติทุก 5 วินาที พร้อมสถานะเวลาสอบและจำนวนคิวชาย/หญิง",
          },
        ],
        tip: "ห้องที่คุณเป็นผู้สร้างจะมีป้าย “ผู้คุมหลัก” สีเขียวเพื่อให้กดกลับเข้าห้องได้ในแตะเดียว",
      },
      {
        id: "controller-timer",
        role: "controller",
        image: "/guide/02-controller-timer.png",
        title: "2. ตั้งค่าห้องใหม่ · ขั้นที่ 1 (ชื่อห้องและเวลาสอบ)",
        subtitle:
          "ห้องสอบใหม่จะเปิดหน้าตั้งค่าโดยเฉพาะก่อนเข้าสู่หน้าดูแลคิว",
        steps: [
          {
            num: 1,
            color: "#0284c7",
            action: "ตั้งชื่อห้องสอบ (ไม่บังคับ)",
            detail:
              "เช่น “ห้อง 302 · กายวิภาค” หากไม่กรอกระบบจะแสดงเป็น “ห้อง <รหัส>”",
          },
          {
            num: 2,
            color: "#059669",
            action: "เลือกวันที่ เวลาเริ่ม (หรือกด “ตอนนี้”) และเวลาสิ้นสุด",
            detail:
              "ช่องวันที่และเวลาแยกชัดเจน และซิงค์กับระยะเวลาสอบอัตโนมัติ เมื่อปรับเวลาสิ้นสุด ระยะเวลาจะคำนวณตามทันที",
          },
          {
            num: 3,
            color: "#059669",
            action: "เลื่อนแถบระยะเวลา หรือแตะ 60m / 90m / 120m / 180m",
            detail: "ปรับระยะเวลาสอบได้ทั้งแบบลากสไลเดอร์ ปุ่มลัด หรือพิมพ์ตัวเลข",
          },
          {
            num: 4,
            color: "#d97706",
            action: "ลากแถบ “งดช่วงต้น” และ “งดช่วงท้าย”",
            detail:
              "ปรับนาทีงดเข้าห้องน้ำ (ค่าเริ่มต้น 30 / 20 นาที) พร้อมดูแถบไทม์ไลน์อัปเดตสดขณะลาก",
          },
          {
            num: 5,
            color: "#059669",
            action: "แตะ “ถัดไป”",
            detail: "บันทึกชื่อห้องและเวลาสอบพร้อมกัน แล้วไปสู่ขั้นที่ 2 (แชร์ห้อง)",
          },
        ],
        tip: "สามารถกลับมาแก้ไขเวลาสอบได้ทุกเมื่อผ่านปุ่มไอคอนสไลเดอร์ที่มุมบนของหน้าดูแลคิว",
      },
      {
        id: "controller-share",
        role: "controller",
        image: "/guide/03-controller-share.png",
        title: "3. ตั้งค่าห้องใหม่ · ขั้นที่ 2 (QR และรหัส 6 หลัก)",
        subtitle:
          "แสดง QR ขนาดใหญ่และรหัสห้อง 6 หลักที่อ่านง่ายโดยไม่ต้องโชว์ลิงก์ URL ยาวๆ",
        steps: [
          {
            num: 1,
            color: "#2563eb",
            action: "แสดง QR โค้ด (แตะเพื่อขยายเต็มจอ)",
            detail: "ผู้ช่วยใช้กล้องมือถือหรือปุ่มสแกนหน้าหลักสแกนเข้าห้องได้ทันที",
          },
          {
            num: 2,
            color: "#059669",
            action: "บอกหรือคัดลอกรหัสห้อง 6 หลัก",
            detail: "จัดรูปแบบให้อ่านง่าย (เช่น K7P · 9M2) พร้อมปุ่มคัดลอกในแตะเดียว",
          },
          {
            num: 3,
            color: "#7c3aed",
            action: "ดูจำนวนผู้เข้าร่วมสดแล้วแตะ “เริ่มดูแลคิว”",
            detail:
              "เข้าสู่หน้าจอจัดการคิว และสามารถเปิดหน้าต่าง QR ซ้ำได้จากไอคอน QR ด้านบน",
          },
        ],
      },
      {
        id: "staff-join",
        role: "staff",
        image: "/guide/04-staff-join.png",
        title: "4. ถามชื่อครั้งเดียว จำตลอดไป",
        subtitle:
          "กรอกชื่อหรือแถวเพียงครั้งแรกครั้งเดียว ครั้งถัดไปหรือเมื่อปลดล็อกหน้าจอมือถือ ระบบจะเข้าห้องให้อัตโนมัติ",
        steps: [
          {
            num: 1,
            color: "#2563eb",
            action: "กรอกชื่อหรือแถวของคุณ (เฉพาะครั้งแรก)",
            detail:
              "ระบบบันทึกชื่อไว้อย่างถาวรบนเครื่อง (localStorage + คุกกี้ 30 วัน + IndexedDB)",
          },
          {
            num: 2,
            color: "#059669",
            action: "แตะ “ถัดไป”",
            detail:
              "เข้าสู่หน้าคิวทันที และเมื่อเปิดห้องอื่นหรือรีเฟรชหน้าจอ ระบบจะล็อกอินเข้าให้โดยไม่ถามชื่อซ้ำ",
          },
        ],
        tip: "ต้องการเปลี่ยนชื่อหรือแถวภายหลัง? แตะป้ายชื่อพร้อมไอคอนดินสอที่แถบด้านบนของห้อง",
      },
      {
        id: "queue-submit",
        role: "staff",
        image: "/guide/05-queue-submit.png",
        title: "5. ลงคิวล่วงหน้าได้ตลอดเวลา และแถบสรุปคิวคู่",
        subtitle:
          "ทั้งผู้คุมหลักและผู้ช่วยสามารถเพิ่มผู้เข้าสอบลงคิวได้เสมอ แม้ยังอยู่ในช่วงงดเข้าห้องน้ำ",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "ดูสถานะเวลาสอบและแถบไทม์ไลน์สด",
            detail: "สีเขียวคือช่วงเปิดให้เข้าห้องน้ำ สีส้มอำพันคือช่วงงดปกติ",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "เลือก ชาย (♂) / หญิง (♀) กรอกเลขผู้เข้าสอบ แล้วแตะ “เพิ่ม”",
            detail:
              "เพิ่มลงคิวรอได้แม้ยังไม่ถึงเวลาเข้าห้องน้ำ โดยระบบจะแสดงข้อความแจ้งสั้นๆ “ยังไม่ถึงเวลาเข้าห้องน้ำ — เพิ่มลงคิวรอไว้แล้ว”",
          },
          {
            num: 3,
            color: "#7c3aed",
            action: "ดูแถบสรุปคิวชาย-หญิงพร้อมกัน",
            detail:
              "เห็นผู้ที่อยู่ในห้องน้ำ คิวถัดไป และจำนวนคนรอของทั้งสองฝั่ง แตะเพื่อเลื่อนไปยังคิวนั้นได้ทันที",
          },
        ],
      },
      {
        id: "controller-queue",
        role: "all",
        image: "/guide/06-controller-queue.png",
        title: "6. จัดการคิวร่วมกัน (เข้า / กลับ / แก้ไข / ยกเลิก) และเรียงลำดับ",
        subtitle:
          "ผู้ช่วยและผู้คุมหลักทุกคนกดเข้า กลับ แก้ไข และยกเลิกได้ ส่วนปุ่มเลื่อนลำดับสงวนไว้เฉพาะผู้คุมหลัก",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "แตะ “เข้า” (→) เพื่อส่งผู้เข้าสอบเข้าห้องน้ำ",
            detail:
              "ช่วงเปิดปกติจะเข้าได้ทันที หากอยู่ในช่วงงด ระบบจะขึ้นแถบถามยืนยันสั้นๆ (“ยังไม่ถึงเวลาเข้าห้องน้ำ — ยืนยันให้เข้า”)",
          },
          {
            num: 2,
            color: "#059669",
            action: "แตะ “กลับแล้ว” (✓) เมื่อผู้เข้าสอบกลับมา",
            detail:
              "ปล่อยห้องน้ำให้ว่างและแจ้งเตือนคิวถัดไปทุกเครื่อง ผู้เข้าสอบสามารถขอเข้าซ้ำได้ไม่จำกัดครั้ง (แสดงป้าย ×2 / ×3 อัตโนมัติ)",
          },
          {
            num: 3,
            color: "#2563eb",
            action: "แตะไอคอนดินสอ (แก้ไข) หรือ × (ยกเลิก)",
            detail:
              "แก้เลขผู้เข้าสอบหรือสลับเพศชาย/หญิงได้ทันทีในแถว หรือยกเลิกคิวที่รออยู่",
          },
          {
            num: 4,
            color: "#7c3aed",
            action: "เฉพาะผู้คุมหลัก: ปุ่มเลื่อนขึ้น (↑) / เลื่อนลง (↓)",
            detail: "มีเฉพาะผู้คุมหลักเท่านั้นที่ปรับลำดับคิวรอได้",
          },
        ],
      },
      {
        id: "alerts-push",
        role: "all",
        image: "/guide/07-alerts-push.png",
        title: "7. การแจ้งเตือนแบบเงียบเปิดอัตโนมัติ และเมนูกระดิ่ง",
        subtitle:
          "แจ้งเตือนเปิดให้อัตโนมัติโดยไม่ต้องตั้งค่าเพิ่ม — แสดงแถบเด่นและสั่น (ไม่มีเสียงดังรบกวนห้องสอบเป็นค่าเริ่มต้น)",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "แถบ “คิวถัดไป” และปุ่ม “รับทราบ”",
            detail:
              "แสดงอัตโนมัติเมื่อห้องน้ำว่างและมีคนรอ แตะ “รับทราบ” เพื่อบอกทุกคนว่าคุณกำลังดูแลคิวนี้อยู่",
          },
          {
            num: 2,
            color: "#2563eb",
            action: "แตะไอคอนกระดิ่งเพื่อปรับการแจ้งเตือน",
            detail:
              "ปิด/เปิดแถบเตือนและสั่น เปิดเสียงเตือนเสริม (ปิดไว้เป็นค่าเริ่มต้น) หรือกดทดสอบ Push หน้าจอล็อก",
          },
        ],
        tip: "สำหรับ iPhone (iOS 16.4+): แตะ แชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิด ExamQ จากไอคอนบนหน้าจอโฮมเพื่อรับแจ้งเตือนหน้าจอล็อก (ไม่ต้องใช้โหมดกันจอดับอีกต่อไป)",
      },
      {
        id: "reset-sync",
        role: "controller",
        image: "/guide/08-reset-sync.png",
        title: "8. ย้อนกลับ แก้ชื่อห้อง ส่งออก Excel (บส. 06) / CSV และจัดการห้องสอบ",
        subtitle:
          "ปุ่มย้อนกลับและแก้ชื่อห้องอยู่ที่แถบด้านบน ส่วนปุ่มส่งออก บส. 06 ล้างคิว และลบห้องแยกไว้อย่างปลอดภัยด้านล่าง",
        steps: [
          {
            num: 1,
            color: "#7c3aed",
            action: "แตะย้อนกลับ (↩) ที่แถบด้านบน",
            detail: "ย้อนกลับการกดเข้า กลับ แก้ไข ยกเลิก หรือเลื่อนลำดับล่าสุดได้ทันที",
          },
          {
            num: 2,
            color: "#0284c7",
            action: "แตะไอคอนดินสอข้างชื่อห้อง",
            detail: "แก้ไขชื่อห้องได้ทันที อัปเดตตรงกันทั้งหน้าหลักและทุกเครื่อง",
          },
          {
            num: 3,
            color: "#059669",
            action: "แตะ “ส่งออก Excel (บส. 06)” หรือ “CSV” ด้านล่างคิว",
            detail:
              "ใช้ได้ทั้งผู้คุมหลักและผู้ช่วย ดาวน์โหลดไฟล์ Excel 2 แท็บ (บส. 06 ขนาด A4 แนวตั้ง 23 แถว/หน้า และแท็บรายละเอียดเวลาไทย UTC+07:00) หรือ CSV ข้อมูลดิบ",
          },
          {
            num: 4,
            color: "#dc2626",
            action: "“ล้างคิว” และ “ปิดห้อง” (รองรับการลบห้องด้วยรหัส 6 หลัก)",
            detail:
              "แยกไว้ด้านล่างเพื่อป้องกันการเผลอกด หากผู้คุมหลักทำสิทธิ์หาย ผู้ช่วยหรือผู้ใช้ที่หน้าหลักสามารถลบห้องได้โดยพิมพ์รหัสห้อง 6 หลักเพื่อยืนยัน",
          },
        ],
        tip: "ควรส่งออก Excel (บส. 06) ก่อนล้างคิวหรือปิดห้อง ห้องที่ไม่มีการใช้งานจะถูกลบอัตโนมัติหลัง 72 ชั่วโมง",
      },
      {
        id: "resume-session",
        role: "all",
        image: "/guide/09-resume-session.png",
        title: "9. กลับเข้าห้องสอบเดิมและล้างสิทธิ์บนเครื่องใช้ร่วมกัน",
        subtitle:
          "เปิดดูรายการห้องที่หน้าหลักเพื่อกลับเข้าห้องได้ในแตะเดียว หรือล้างสิทธิ์ที่บันทึกไว้เมื่อใช้เครื่องสาธารณะ",
        steps: [
          {
            num: 1,
            color: "#059669",
            action: "สังเกตป้าย “ผู้คุมหลัก” สีเขียวแล้วแตะ “เปิด”",
            detail: "ห้องที่คุณสร้างจะถูกเน้นไว้ให้กลับเข้าโหมดผู้คุมหลักได้ทันที",
          },
          {
            num: 2,
            color: "#dc2626",
            action: "แตะ “×” ท้ายแถวห้องเพื่อล้างสิทธิ์บนเครื่องนี้",
            detail:
              "ลบรหัสผู้คุมหลักและสิทธิ์ผู้ช่วยของห้องนั้นออกจากเบราว์เซอร์ (เหมาะสำหรับแท็บเล็ตที่ใช้ร่วมกัน)",
          },
        ],
      },
    ],
  },
};
