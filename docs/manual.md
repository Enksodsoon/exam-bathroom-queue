# ExamQ User Manual / คู่มือการใช้งาน ExamQ (v0.3.1)

> Visual step-by-step bilingual guide for **Exam Controllers** and **Proctor Members**.
> คู่มือการใช้งานแบบกระชับพร้อมภาพประกอบ 2 ภาษา สำหรับ **ผู้คุมสอบหลัก (Controller)** และ **ผู้ช่วยคุมสอบ (Member)**

Inside the live web app, open the interactive guide at **`/guide`** (click **Guide** / **คู่มือ** in the top bar).

---

## 1. Home & Open Exam Rooms / หน้าหลักและรายการห้องสอบที่เปิดอยู่

![Home & Open Exam Rooms](../public/guide/01-home.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Switch Language (“ไทย” / “EN”) & Theme** — Toggle English/Thai and Light/Dark mode from the top-right bar. | **สลับภาษา (“ไทย” / “EN”) และโหมดมืด/สว่าง** — เลือกภาษาและธีมที่มุมขวาบนได้ตลอดเวลา |
| **2** | **Controller: Tap “New Room”** — Creates a room with a permanent 6-character code and opens the 2-step Setup Wizard. | **ผู้คุมหลัก: แตะ “สร้างห้อง”** — สร้างห้องสอบพร้อมรหัส 6 หลักถาวร และเปิดหน้าตั้งค่า 2 ขั้นตอน |
| **3** | **Enter a 6-character room code or tap Scan QR** — Type the 6-character room code (auto-uppercase) or tap the QR icon to scan the Controller’s screen. | **พิมพ์รหัสห้อง 6 หลัก หรือแตะไอคอนสแกน QR** — พิมพ์รหัส 6 ตัวอักษร (แปลงเป็นตัวพิมพ์ใหญ่อัตโนมัติ) หรือแตะปุ่ม QR เพื่อสแกนจากหน้าจอผู้คุมหลัก |
| **4** | **Or tap “Join” / “Open” in Open Rooms** — The Open Rooms directory refreshes every 5 seconds with live status, M/F counts, and 1-tap entry. | **หรือแตะ “เข้าห้อง” / “เปิด” จากรายการห้องที่เปิดอยู่** — รายการห้องรีเฟรชอัตโนมัติทุก 5 วินาที พร้อมสถานะเวลาสอบและจำนวนคิวชาย/หญิง |

> **Host Badge / ป้ายผู้คุมหลัก:** Your own created rooms display a green **Host / ผู้คุมหลัก** badge so you can return to them in one tap.

---

## 2. Room Setup · Step 1 (Name & Schedule) / ตั้งค่าห้องใหม่ · ขั้นที่ 1 (ชื่อห้องและเวลาสอบ)

![Room Setup Step 1](../public/guide/02-controller-timer.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Enter an optional Room Name** — Name the hall (e.g., `Hall 302 · Anatomy`). If blank, ExamQ displays `Room <CODE>`. | **ตั้งชื่อห้องสอบ (ไม่บังคับ)** — เช่น `ห้อง 302 · กายวิภาค` หากไม่กรอกระบบจะแสดงเป็น `ห้อง <รหัส>` |
| **2** | **Pick Date, Start Time (or “Now”) & End Time** — Separate Date and Time fields stay synced with Duration (changing End Time updates Duration and vice versa). | **เลือกวันที่ เวลาเริ่ม (หรือกด “ตอนนี้”) และเวลาสิ้นสุด** — ช่องวันที่และเวลาแยกชัดเจน และซิงค์กับระยะเวลาสอบอัตโนมัติ |
| **3** | **Drag the Duration slider or tap 60m / 90m / 120m / 180m** — Adjust exam length with the slider, quick presets, or exact minute input. | **เลื่อนแถบระยะเวลา หรือแตะ 60m / 90m / 120m / 180m** — ปรับระยะเวลาสอบได้ทั้งแบบลากสไลเดอร์ ปุ่มลัด หรือพิมพ์ตัวเลข |
| **4** | **Adjust No-Toilet Start & End sliders** — Drag either band (default `30m` start / `20m` end) and watch the live timeline bar update immediately. | **ลากแถบ “งดช่วงต้น” และ “งดช่วงท้าย”** — ปรับนาทีงดเข้าห้องน้ำ (ค่าเริ่มต้น `30` / `20` นาที) พร้อมดูแถบไทม์ไลน์อัปเดตสดขณะลาก |
| **5** | **Tap “Continue”** — Saves the room name and schedule together and advances to Step 2 (Share). | **แตะ “ถัดไป”** — บันทึกชื่อห้องและเวลาสอบพร้อมกัน แล้วไปสู่ขั้นที่ 2 (แชร์ห้อง) |

> **Edit Anytime / แก้ไขได้ตลอดเวลา:** Reopen the same Schedule editor anytime later from the **Sliders** icon in the monitoring header.

---

## 3. Room Setup · Step 2 (QR & 6-Char Code) / ตั้งค่าห้องใหม่ · ขั้นที่ 2 (QR และรหัส 6 หลัก)

![Room Setup Step 2](../public/guide/03-controller-share.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Show the QR code (tap to enlarge)** — Proctors scan directly with their phone camera or the Home QR scanner. | **แสดง QR โค้ด (แตะเพื่อขยายเต็มจอ)** — ผู้ช่วยใช้กล้องมือถือหรือปุ่มสแกนหน้าหลักสแกนเข้าห้องได้ทันที |
| **2** | **Read or Copy the 6-character code** — Formatted clearly (e.g., `K7P · 9M2`) with a 1-tap Copy button and no raw URLs. | **บอกหรือคัดลอกรหัสห้อง 6 หลัก** — จัดรูปแบบให้อ่านง่าย (เช่น `K7P · 9M2`) พร้อมปุ่มคัดลอกในแตะเดียวโดยไม่ต้องโชว์ลิงก์ URL ยาวๆ |
| **3** | **Watch live member count & tap “Start Monitoring”** — Enter the live monitoring screen whenever ready; tap the QR icon in the header to reopen Share later. | **ดูจำนวนผู้เข้าร่วมสดแล้วแตะ “เริ่มดูแลคิว”** — เข้าสู่หน้าจอจัดการคิว และสามารถเปิดหน้าต่าง QR ซ้ำได้จากไอคอน QR ด้านบน |

---

## 4. Ask Name Once, Remember Forever / ถามชื่อครั้งเดียว จำตลอดไป

![Ask Name Once](../public/guide/04-staff-join.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Type your name or row (first visit only)** — Saved persistently across localStorage, 30-day cookie, and IndexedDB on your device. | **กรอกชื่อหรือแถวของคุณ (เฉพาะครั้งแรก)** — ระบบบันทึกชื่อไว้อย่างถาวรบนเครื่อง (`localStorage` + คุกกี้ 30 วัน + `IndexedDB`) |
| **2** | **Tap “Continue”** — Joins immediately. Future rooms, reloads, or iPhone screen-lock reopens auto-join without asking again. | **แตะ “ถัดไป”** — เข้าสู่หน้าคิวทันที และเมื่อเปิดห้องอื่น รีเฟรช หรือปลดล็อกหน้าจอมือถือ ระบบจะเข้าห้องให้อัตโนมัติโดยไม่ถามชื่อซ้ำ |

> **Edit Name / เปลี่ยนชื่อ:** Tap your name with the pencil icon in the room header anytime to update your proctor label.

---

## 5. Pre-Register Anytime & Dual Queue Summary / ลงคิวล่วงหน้าได้ตลอดเวลา และแถบสรุปคิวคู่

![Pre-Register & Queue Summary](../public/guide/05-queue-submit.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Check Window Status & Live Timeline** — Green (`Open`) during normal bathroom hours, or amber during no-toilet periods. | **ดูสถานะเวลาสอบและแถบไทม์ไลน์สด** — สีเขียวคือช่วงเปิดให้เข้าห้องน้ำ สีส้มอำพันคือช่วงงดปกติ |
| **2** | **Select Male (♂) or Female (♀) & enter Student #** — Tap **Add** anytime, even during no-toilet periods (shows a non-blocking “Not bathroom time yet — added to queue” notice). | **เลือก ชาย (♂) / หญิง (♀) กรอกเลขผู้เข้าสอบ แล้วแตะ “เพิ่ม”** — เพิ่มลงคิวรอได้แม้ยังไม่ถึงเวลาเข้าห้องน้ำ (แสดงข้อความแจ้งสั้นๆ “ยังไม่ถึงเวลาเข้าห้องน้ำ — เพิ่มลงคิวรอไว้แล้ว”) |
| **3** | **Scan the Male / Female Summary Strip** — View who is currently out, who is Next, and waiting counts; tap either card to jump to that column. | **ดูแถบสรุปคิวชาย-หญิงพร้อมกัน** — เห็นผู้ที่อยู่ในห้องน้ำ คิวถัดไป และจำนวนคนรอของทั้งสองฝั่ง แตะเพื่อเลื่อนไปยังคิวนั้นได้ทันที |

---

## 6. Shared Queue Controls & Controller Reorder / จัดการคิวร่วมกัน และเรียงลำดับ

![Shared Queue Controls](../public/guide/06-controller-queue.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Tap “Go” (→)** — Sends the student in immediately when Open. During no-toilet periods, tapping Go asks for a quick confirmation (**Confirm Go**). | **แตะ “เข้า” (→)** — ช่วงเปิดปกติจะเข้าได้ทันที หากอยู่ในช่วงงด ระบบจะขึ้นแถบถามยืนยันสั้นๆ (**ยืนยันให้เข้า**) |
| **2** | **Tap “Back” (✓)** — Frees the bathroom and triggers the Next-Up alert on all devices. Students can visit unlimited times (marked with a subtle `×2` / `×3` repeat badge). | **แตะ “กลับแล้ว” (✓)** — ปล่อยห้องน้ำให้ว่างและแจ้งเตือนคิวถัดไปทุกเครื่อง ผู้เข้าสอบเข้าซ้ำได้ไม่จำกัดครั้ง (แสดงป้าย `×2` / `×3` อัตโนมัติ) |
| **3** | **Tap Edit (pencil) or Cancel (×)** — Fix a typo in Student # or switch Male/Female inline, or cancel a waiting entry (available to both Members and Controller). | **แตะไอคอนดินสอ (แก้ไข) หรือ × (ยกเลิก)** — แก้เลขผู้เข้าสอบหรือสลับเพศชาย/หญิงในแถว หรือยกเลิกคิวที่รออยู่ได้ทุกคน |
| **4** | **Controller only: Move Up (↑) / Move Down (↓)** — Only the room Controller sees reorder arrows to reprioritize waiting students. | **เฉพาะผู้คุมหลัก: ปุ่มเลื่อนขึ้น (↑) / เลื่อนลง (↓)** — มีเฉพาะผู้คุมหลักเท่านั้นที่ปรับลำดับคิวรอได้ |

---

## 7. Quiet Auto-ON Notifications & Bell Menu / การแจ้งเตือนแบบเงียบเปิดอัตโนมัติ และเมนูกระดิ่ง

![Notifications & Bell Menu](../public/guide/07-alerts-push.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Next-Up Spotlight Banner & “Ack”** — Appears automatically whenever a bathroom frees up with someone waiting (banner + vibration only by default). Tap **Ack** to broadcast who is escorting them. | **แถบ “คิวถัดไป” และปุ่ม “รับทราบ”** — แสดงอัตโนมัติเมื่อห้องน้ำว่างและมีคนรอ (แถบเตือน + สั่น ไม่มีเสียงเป็นค่าเริ่มต้น) แตะ **รับทราบ** เพื่อบอกทุกคนว่าคุณกำลังดูแลคิวนี้อยู่ |
| **2** | **Tap the Bell icon** — Mute/unmute banner & vibration, toggle optional **Sound chime** (off by default), or send a **Test push** when lock-screen Web Push is active. | **แตะไอคอนกระดิ่ง** — ปิด/เปิดแถบเตือนและสั่น เปิด**เสียงเตือน**เสริม (ปิดไว้เป็นค่าเริ่มต้น) หรือกด**ทดสอบ Push** หน้าจอล็อก |

> **iPhone Lock-Screen Alerts / แจ้งเตือนหน้าจอล็อกบน iPhone:** On iOS 16.4+, tap **Share → Add to Home Screen** and open ExamQ from your Home Screen icon. Wake Lock has been removed.

---

## 8. Undo, Room Rename, Export CSV & Room Controls / ย้อนกลับ แก้ชื่อห้อง ส่งออก CSV และจัดการห้องสอบ

![Room Controls](../public/guide/08-reset-sync.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Tap Undo (↩) in the header** — Reverts the latest Go, Back, Edit, Cancel, or Reorder action. | **แตะย้อนกลับ (↩) ที่แถบด้านบน** — ย้อนกลับการกดเข้า กลับ แก้ไข ยกเลิก หรือเลื่อนลำดับล่าสุดได้ทันที |
| **2** | **Tap the Pencil icon beside the Room Name** — Rename the exam room inline anytime; updates live on Home and all connected screens. | **แตะไอคอนดินสอข้างชื่อห้อง** — แก้ไขชื่อห้องได้ทันที อัปเดตตรงกันทั้งหน้าหลักและทุกเครื่อง |
| **3** | **Tap “Export CSV” below the queues** — Downloads an Excel-ready UTF-8 log with timestamps and durations. | **แตะ “ส่งออก CSV” ด้านล่างคิว** — ดาวน์โหลดบันทึกเวลาเข้า-ออกและระยะเวลาเป็นไฟล์ CSV พร้อมเปิดใน Excel |
| **4** | **“Clear Queue” & “End Room” (2-step confirm)** — Separated below the queues to prevent accidental taps; confirmations appear underneath without shifting buttons. | **“ล้างคิว” และ “ปิดห้อง” (ยืนยัน 2 ขั้นตอน)** — แยกไว้ด้านล่างเพื่อป้องกันการเผลอกด โดยแถบยืนยันจะเปิดด้านล่างโดยไม่ขยับปุ่มอื่น |

> **Auto-Expiry / ลบห้องอัตโนมัติ 72 ชม.:** Export CSV before clearing or ending a room. Inactive rooms auto-delete after **72 hours**.

---

## 9. Returning to Open Rooms & Shared Devices / กลับเข้าห้องสอบเดิมและล้างสิทธิ์บนเครื่องใช้ร่วมกัน

![Returning to Open Rooms](../public/guide/09-resume-session.png)

| # | English | ภาษาไทย |
|---|---|---|
| **1** | **Look for the green “Host” badge & tap “Open”** — Rooms you created stay highlighted so you can jump straight back into Controller mode. | **สังเกตป้าย “ผู้คุมหลัก” สีเขียวแล้วแตะ “เปิด”** — ห้องที่คุณสร้างจะถูกเน้นไว้ให้กลับเข้าโหมดผู้คุมหลักได้ทันที |
| **2** | **Tap “×” on a room row to forget local access** — Clears your saved Controller key and Staff token for that room from the browser (useful on shared hall tablets). | **แตะ “×” ท้ายแถวห้องเพื่อล้างสิทธิ์บนเครื่องนี้** — ลบรหัสผู้คุมหลักและสิทธิ์ผู้ช่วยของห้องนั้นออกจากเบราว์เซอร์ (เหมาะสำหรับแท็บเล็ตที่ใช้ร่วมกัน) |
