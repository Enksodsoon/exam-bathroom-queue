export type Locale = "en" | "th";

export interface Translations {
  // Common
  appName: string;
  bathroomQueue: string;
  controller: string;
  staff: string;
  male: string;
  female: string;
  back: string;
  cancel: string;
  close: string;
  confirm: string;
  loading: string;
  connectingLabel: string;
  liveSync: string;
  reconnecting: string;
  reconnectingShort: string;
  reconnectingNotice: string;
  switchToDark: string;
  switchToLight: string;
  switchLanguageLabel: string;
  skipToContent: string;

  // Home
  homeSubtitle: string;
  newExam: string;
  newExamDesc: string;
  createExamAria: string;
  create: string;
  starting: string;
  unableToStart: string;
  joinSession: string;
  joinSessionDesc: string;
  orPasteInvite: string;
  joinSessionAria: string;
  sessionInputAria: string;
  staffLinkPlaceholder: string;
  pasteLinkError: string;
  joinButton: string;

  // QR Scanner
  scanQrCode: string;
  closeQrScanner: string;
  qrScannerStarting: string;
  cameraPreviewAria: string;
  qrScannerHint: string;
  qrScannerNoCamera: string;
  qrScannerBlocked: string;
  qrScannerNotExamQ: string;

  // Staff Join
  staffCheckIn: string;
  yourNameAria: string;
  yourNamePlaceholder: string;
  joining: string;
  enterNameError: string;
  maxLabelCharsError: string;
  failedJoinError: string;
  inviteRotatedNotice: string;
  controllerKeyInvalidNotice: string;
  missingInviteNotice: string;
  scanNewQrLink: string;

  // Staff View
  submitStudentAria: string;
  submitStudentBtnAria: string;
  studentNumberAria: string;
  studentNumberPlaceholder: string;
  enterStudentError: string;
  maxCharsError: string;
  failedSubmitError: string;
  submitButton: string;
  addingButton: string;
  switchStaffTitle: string;
  switchStaffConfirm: string;
  switchStaffNeedsInvite: string;
  muteAlerts: string;
  unmuteAlerts: string;
  reconnectingStaffTitle: string;
  reconnectingStaffBody: string;
  addedStatus: string;

  // Push Alerts
  pushOn: string;
  pushOff: string;
  pushBlocked: string;
  pushOnTitle: string;
  pushOffTitle: string;
  pushBlockedTitle: string;
  testSound: string;
  testSoundTitle: string;
  iosHelpButton: string;
  iosHelpTitle: string;
  iosHelpHint: string;
  pushUnsupported: string;
  pushNotConfigured: string;
  pushJoinFirst: string;
  pushDeniedError: string;
  pushDismissedError: string;
  pushIncompleteSubscription: string;
  pushEnableFailed: string;
  pushDisableFailed: string;
  pushTestNotReady: string;
  pushTestAllowFirst: string;
  pushTestNotSubscribed: string;
  pushTestFailed: string;
  liveInThisTab: string;
  testAlertRan: string;
  enableAlerts: string;
  turnOffAlerts: string;
  testLockScreen: string;
  pushStatusPrefix: string;
  pushStatusNotEnabled: string;
  pushStatusTestNeeded: string;
  pushStatusTestSent: string;
  pushStatusUnavailable: string;
  testLockScreenSent: string;
  wakeLockOn: string;
  wakeLockOff: string;
  acknowledge: string;
  coveredBy: string;
  authorName: string;
  authorRole: string;
  copyrightNotice: string;
  guideLabel: string;
  guideAria: string;
  backToApp: string;
  exportCsv: string;
  exportCsvAria: string;
  undoBtn: string;
  undoAria: string;
  enlargeQr: string;
  closeQrModal: string;
  scannerModalTitle: string;
  waitingShort: string;
  resumeSessionTitle: string;
  resumeBtn: string;
  dismissRecentAria: string;
  backToSession: string;
  endRoomBtn: string;
  confirmEndRoom: string;
  autoExpireNote: string;

  // Controller Dashboard
  timerButton: string;
  timerAria: string;
  qrButton: string;
  qrAria: string;
  staffButtonAria: string;
  clearSessionAria: string;
  clearSessionLabel: string;
  roomToolsTitle: string;
  dangerZoneLabel: string;
  jumpToQueueHint: string;
  jumpToSectionLabel: string;
  forceClear: string;
  confirmClear: string;
  setupStep1Title: string;
  setupStep1Body: string;
  setupStep1Btn: string;
  setupStep2Title: string;
  setupStep2Body: string;
  setupStep2Btn: string;
  timerDrawerTitle: string;
  closeTimerAria: string;
  startTimeLabel: string;
  setStartNow: string;
  setStartNowAria: string;
  durationMinLabel: string;
  offsetMinLabel: string;
  blocksLegend: string;
  blockFirstLabel: string;
  blockLastLabel: string;
  blocksZeroHint: string;
  normalWindowLabel: string;
  resetBlocksBtn: string;
  confirmOverrideOnlyLabel: string;
  saveExamConfig: string;
  saveExamConfigAria: string;
  savingConfig: string;
  timerSaved: string;
  invalidStartTimeError: string;
  invalidDurationError: string;
  invalidBlockMinutesError: string;
  confirmNoWindowError: string;
  invalidOffsetError: string;
  sessionClearedStatus: string;
  staffDrawerTitle: string;
  closeStaffAria: string;
  noStaffJoined: string;
  quickAddLabel: string;
  overrideLabel: string;
  controllerOverrideAria: string;
  addAndEnterBtn: string;
  addToQueueBtn: string;
  addStudentBtnAria: string;
  addingBtn: string;
  outPrefix: string;

  // QR Share Card
  shareStaffJoin: string;
  staffJoinLinkAria: string;
  copyLinkAria: string;
  linkCopiedAria: string;
  rotateInviteAria: string;
  copyManualFallback: string;
  copied: string;
  copyLink: string;
  rotating: string;
  newLink: string;

  // Queue Column
  maleQueueTitle: string;
  femaleQueueTitle: string;
  maleQueueAria: string;
  femaleQueueAria: string;
  inBathroom: string;
  vacant: string;
  markReturned: string;
  markReturnedAria: string;
  enter: string;
  enterBathroomAria: string;
  fifoEnterDisabledHint: string;
  moveUpAria: string;
  moveDownAria: string;
  removeAria: string;
  emptyQueue: string;
  historyLabel: string;
  returnedStatus: string;
  removedStatus: string;
  waitingCount: string;
  waitingBadge: string;
  moreWaiting: string;

  // Alert Banner
  nextUp: string;
  dismissAlertAria: string;

  // Session Error / Recovery
  sessionNotFoundTitle: string;
  sessionNotFoundBody: string;
  storageWarningController: string;
  storageWarningStaff: string;
  startNewSession: string;
  backHome: string;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    appName: "ExamQ",
    bathroomQueue: "Bathroom Queue",
    controller: "Controller",
    staff: "Staff",
    male: "Male",
    female: "Female",
    back: "Back",
    cancel: "Cancel",
    close: "Close",
    confirm: "Confirm",
    loading: "Loading",
    connectingLabel: "Connecting…",
    liveSync: "Live Sync",
    reconnecting: "Reconnecting…",
    reconnectingShort: "Reconnecting…",
    reconnectingNotice: "Reconnecting. Queue may be out of date.",
    switchToDark: "Switch to dark mode",
    switchToLight: "Switch to light mode",
    switchLanguageLabel: "ไทย — Switch language to Thai",
    skipToContent: "Skip to main content",

    homeSubtitle: "Live exam hall bathroom queues for controllers and row proctors.",
    newExam: "New Exam",
    newExamDesc: "Set the exam timer, share a QR invite, and manage both queues.",
    createExamAria: "Create Exam Session",
    create: "Create",
    starting: "Starting…",
    unableToStart: "Unable to start session.",
    joinSession: "Join Session",
    joinSessionDesc: "Scan the controller's QR code or paste the full invite link.",
    orPasteInvite: "or paste invite link",
    joinSessionAria: "Join Session",
    sessionInputAria: "Session ID or Link",
    staffLinkPlaceholder: "Paste staff invite link",
    pasteLinkError: "Paste the full staff invite link from the controller.",
    joinButton: "Join",

    scanQrCode: "Scan QR code",
    closeQrScanner: "Close scanner",
    qrScannerStarting: "Starting camera…",
    cameraPreviewAria: "Camera preview",
    qrScannerHint: "Point camera at the controller's QR code.",
    qrScannerNoCamera: "Camera unavailable here. Paste the link below instead.",
    qrScannerBlocked: "Camera blocked. Paste the link below.",
    qrScannerNotExamQ: "Wrong QR. Use the staff invite.",

    staffCheckIn: "Staff Check-In",
    yourNameAria: "Your Name or Label",
    yourNamePlaceholder: "Your name or room",
    joining: "Joining…",
    enterNameError: "Enter your name or hall label.",
    maxLabelCharsError: "Max 40 characters.",
    failedJoinError: "Failed to join session.",
    inviteRotatedNotice:
      "Your session link was refreshed by the controller. Scan the latest QR code to rejoin.",
    controllerKeyInvalidNotice:
      "Controller link is invalid or expired. Ask the controller for a valid link.",
    missingInviteNotice:
      "This link is missing an invite code. Ask the controller to show the QR code or share the full invite link.",
    scanNewQrLink: "Scan QR on Home",

    submitStudentAria: "Submit Student to Bathroom Queue",
    submitStudentBtnAria: "Submit Student",
    studentNumberAria: "Student Number",
    studentNumberPlaceholder: "Student #",
    enterStudentError: "Enter a student number.",
    maxCharsError: "Max 32 characters.",
    failedSubmitError: "Failed to submit student.",
    submitButton: "Submit",
    addingButton: "Adding…",
    switchStaffTitle: "Switch Staff",
    switchStaffConfirm: "Switch staff?",
    switchStaffNeedsInvite: "Needs QR or invite link to rejoin.",
    muteAlerts: "Mute Alerts",
    unmuteAlerts: "Unmute Alerts",
    reconnectingStaffTitle: "Reconnecting. New submissions are paused.",
    reconnectingStaffBody:
      "The queue below is the last synced view. Your entry stays here while this page is open.",
    addedStatus: "added",

    pushOn: "Push On",
    pushOff: "Push",
    pushBlocked: "Blocked",
    pushOnTitle: "Background Push Alerts On (tap to turn off)",
    pushOffTitle: "Enable Background & Lock-Screen Push Alerts",
    pushBlockedTitle: "Notifications blocked in browser settings",
    testSound: "Test sound",
    testSoundTitle: "Test in-tab sound alert",
    iosHelpButton: "iPhone help",
    iosHelpTitle: "How to enable lock-screen alerts on iPhone",
    iosHelpHint:
      "On iPhone (iOS 16.4+): tap Share → Add to Home Screen, open ExamQ from its Home Screen icon, then enable Push. Allow alerts in Settings → Notifications.",
    pushUnsupported: "Push notifications are not supported on this browser.",
    pushNotConfigured: "Push notifications are not configured on the server yet.",
    pushJoinFirst: "Join the session first to enable alerts.",
    pushDeniedError: "Notifications are blocked in browser settings.",
    pushDismissedError: "Notification permission was dismissed.",
    pushIncompleteSubscription: "Browser returned an incomplete push subscription.",
    pushEnableFailed: "Could not enable push notifications.",
    pushDisableFailed: "Could not disable push notifications.",
    pushTestNotReady: "Push notifications are not configured or this device is not joined.",
    pushTestAllowFirst: "Allow notifications before testing this device.",
    pushTestNotSubscribed: "This device is not subscribed to background alerts.",
    pushTestFailed: "Lock-screen test failed.",
    liveInThisTab: "Live in this tab",
    testAlertRan: "Test alert. Check volume if silent.",
    enableAlerts: "Enable alerts",
    turnOffAlerts: "Turn off",
    testLockScreen: "Test lock-screen alert",
    pushStatusPrefix: "Push",
    pushStatusNotEnabled: "Not enabled",
    pushStatusTestNeeded: "Test needed",
    pushStatusTestSent: "Test acknowledged",
    pushStatusUnavailable: "Unavailable",
    testLockScreenSent: "Push accepted. Lock your phone to check the alert.",
    wakeLockOn: "Screen Awake",
    wakeLockOff: "Keep Awake",
    acknowledge: "Acknowledge",
    coveredBy: "Covered by",
    authorName: "Piyakawin Sodsoon",
    authorRole: "Creator & Developer",
    copyrightNotice: "© 2026 Piyakawin Sodsoon",
    guideLabel: "Guide",
    guideAria: "Guide — Open instruction manual",
    backToApp: "Back to ExamQ",
    exportCsv: "Export CSV",
    exportCsvAria: "Export CSV — exam log",
    undoBtn: "Undo",
    undoAria: "Undo last queue action",
    enlargeQr: "Enlarge QR",
    closeQrModal: "Close large QR",
    scannerModalTitle: "Scan Staff Invite QR",
    waitingShort: "waiting",
    resumeSessionTitle: "Resume Active Session",
    resumeBtn: "Resume",
    dismissRecentAria: "Dismiss saved session",
    backToSession: "Back to Session",
    endRoomBtn: "End Room",
    confirmEndRoom: "Confirm Delete",
    autoExpireNote: "Rooms auto-delete after 24h of inactivity.",

    timerButton: "Timer",
    timerAria: "Exam Timer Settings",
    qrButton: "QR",
    qrAria: "Share QR Code",
    staffButtonAria: "Connected Staff",
    clearSessionAria: "Clear Session",
    clearSessionLabel: "Clear Session",
    roomToolsTitle: "Room management",
    dangerZoneLabel: "Danger zone",
    jumpToQueueHint: "Jump to queue",
    jumpToSectionLabel: "Jump to section",
    forceClear: "Force Clear",
    confirmClear: "Confirm Clear",
    setupStep1Title: "1 of 2 · Set up the exam",
    setupStep1Body: "Choose the start time and duration before opening the queue.",
    setupStep1Btn: "Set exam timer",
    setupStep2Title: "2 of 2 · Invite your proctors",
    setupStep2Body: "Share the staff QR or link. This step clears once the first proctor joins.",
    setupStep2Btn: "Invite proctors",
    timerDrawerTitle: "Exam Timer",
    closeTimerAria: "Close Timer",
    startTimeLabel: "Start Time",
    setStartNow: "Set Start = Now",
    setStartNowAria: "Set Start = Now",
    durationMinLabel: "Duration (min)",
    offsetMinLabel: "Offset (min)",
    blocksLegend: "Bathroom request blocks",
    blockFirstLabel: "Block first (minutes)",
    blockLastLabel: "Block last (minutes)",
    blocksZeroHint: "0 means no block.",
    normalWindowLabel: "Normal request window:",
    resetBlocksBtn: "Reset to 30 / 20",
    confirmOverrideOnlyLabel:
      "These blocks leave no normal bathroom window. Confirm override-only exam.",
    saveExamConfig: "Save Exam Config",
    saveExamConfigAria: "Save Exam Config",
    savingConfig: "Saving…",
    timerSaved: "Timer saved.",
    invalidStartTimeError: "Enter a valid start time.",
    invalidDurationError: "Use whole minutes (1 or more).",
    invalidBlockMinutesError: "Use whole minutes from 0 to 180 minutes.",
    confirmNoWindowError:
      "Confirm that there is no normal bathroom window before saving.",
    invalidOffsetError: "Offset must be a number.",
    sessionClearedStatus: "Session cleared.",
    staffDrawerTitle: "Checked In Staff",
    closeStaffAria: "Close Staff List",
    noStaffJoined: "No staff joined yet.",
    quickAddLabel: "Quick Add",
    overrideLabel: "Override",
    controllerOverrideAria: "Controller Override",
    addAndEnterBtn: "Add & Enter",
    addToQueueBtn: "Add to Queue",
    addStudentBtnAria: "Add Student",
    addingBtn: "Adding…",
    outPrefix: "Out:",

    shareStaffJoin: "Share Staff Join",
    staffJoinLinkAria: "Staff Join Link",
    copyLinkAria: "Copy Link",
    linkCopiedAria: "Link Copied",
    rotateInviteAria: "Rotate Join Link",
    copyManualFallback: "Clipboard unavailable — link selected for manual copy.",
    copied: "Copied",
    copyLink: "Copy",
    rotating: "Rotating…",
    newLink: "New Link",

    maleQueueTitle: "Male",
    femaleQueueTitle: "Female",
    maleQueueAria: "Male Queue",
    femaleQueueAria: "Female Queue",
    inBathroom: "In Bathroom",
    vacant: "Vacant",
    markReturned: "Mark Returned",
    markReturnedAria: "Mark Returned",
    enter: "Enter",
    enterBathroomAria: "Enter Bathroom",
    fifoEnterDisabledHint: "Move to #1 or enable Override to admit out of order",
    moveUpAria: "Move Up",
    moveDownAria: "Move Down",
    removeAria: "Remove",
    emptyQueue: "Empty queue",
    historyLabel: "History",
    returnedStatus: "Returned",
    removedStatus: "Removed",
    waitingCount: "waiting",
    waitingBadge: "Waiting",
    moreWaiting: "more waiting",

    nextUp: "Next",
    dismissAlertAria: "Dismiss",

    sessionNotFoundTitle: "Session Not Found",
    sessionNotFoundBody: "Expired or invalid ID.",
    storageWarningController: "Reloading may end controller access.",
    storageWarningStaff: "Reloading requires joining again.",
    startNewSession: "Start New Session",
    backHome: "Back to Home",
  },
  th: {
    appName: "ExamQ",
    bathroomQueue: "คิวเข้าห้องน้ำห้องสอบ",
    controller: "ผู้คุมสอบหลัก",
    staff: "ผู้ช่วยคุมสอบ",
    male: "ชาย",
    female: "หญิง",
    back: "กลับ",
    cancel: "ยกเลิก",
    close: "ปิด",
    confirm: "ยืนยัน",
    loading: "กำลังโหลด",
    connectingLabel: "กำลังเชื่อมต่อ…",
    liveSync: "ซิงค์สด",
    reconnecting: "กำลังเชื่อมต่อใหม่…",
    reconnectingShort: "เชื่อมต่อใหม่",
    reconnectingNotice: "กำลังเชื่อมต่อใหม่ ข้อมูลคิวอาจไม่อัปเดต",
    switchToDark: "สลับเป็นโหมดมืด",
    switchToLight: "สลับเป็นโหมดสว่าง",
    switchLanguageLabel: "EN — สลับเป็นภาษาอังกฤษ",
    skipToContent: "ข้ามไปยังเนื้อหาหลัก",

    homeSubtitle: "ระบบจัดการคิวเข้าห้องน้ำห้องสอบแบบเรียลไทม์สำหรับผู้คุมสอบ",
    newExam: "สร้างห้องสอบใหม่",
    newExamDesc: "ตั้งเวลาสอบ แชร์ QR เชิญผู้ช่วย และจัดการคิวชาย-หญิงพร้อมกัน",
    createExamAria: "สร้างห้องสอบใหม่",
    create: "สร้างห้อง",
    starting: "กำลังสร้าง…",
    unableToStart: "ไม่สามารถสร้างห้องสอบได้",
    joinSession: "เข้าร่วมห้องสอบ",
    joinSessionDesc: "สแกน QR โค้ดจากผู้คุมห้อง หรือวางลิงก์เชิญแบบเต็ม",
    orPasteInvite: "หรือวางลิงก์เชิญ",
    joinSessionAria: "เข้าร่วมห้องสอบ",
    sessionInputAria: "ลิงก์หรือรหัสห้องสอบ",
    staffLinkPlaceholder: "วางลิงก์เชิญผู้ช่วยคุมสอบ",
    pasteLinkError: "กรุณาวางลิงก์เชิญผู้ช่วยคุมสอบจากผู้คุมสอบหลัก",
    joinButton: "เข้าร่วม",

    scanQrCode: "สแกน QR โค้ด",
    closeQrScanner: "ปิดกล้องสแกน QR",
    qrScannerStarting: "กำลังเปิดกล้อง…",
    cameraPreviewAria: "ภาพตัวอย่างจากกล้อง",
    qrScannerHint: "เล็งกล้องไปที่ QR โค้ดของผู้คุมสอบหลัก",
    qrScannerNoCamera: "ไม่สามารถใช้กล้องได้ กรุณาวางลิงก์ด้านล่างแทน",
    qrScannerBlocked: "ไม่ได้รับอนุญาตใช้กล้อง กรุณาอนุญาตหรือวางลิงก์ด้านล่าง",
    qrScannerNotExamQ: "QR โค้ดนี้ไม่ใช่ลิงก์เข้าร่วม ExamQ",

    staffCheckIn: "ลงชื่อผู้ช่วยคุมสอบ",
    yourNameAria: "ชื่อหรือห้องสอบของคุณ",
    yourNamePlaceholder: "ชื่อหรือห้องสอบของคุณ",
    joining: "กำลังเข้าร่วม…",
    enterNameError: "กรุณากรอกชื่อของคุณ",
    maxLabelCharsError: "ไม่เกิน 40 ตัวอักษร",
    failedJoinError: "เข้าร่วมห้องสอบไม่สำเร็จ",
    inviteRotatedNotice:
      "ผู้คุมสอบหลักเปลี่ยนลิงก์เชิญแล้ว กรุณาสแกน QR โค้ดล่าสุดเพื่อเข้าร่วมใหม่",
    controllerKeyInvalidNotice:
      "ลิงก์ผู้คุมสอบหลักไม่ถูกต้องหรือหมดอายุ กรุณาขอลิงก์ใหม่จากผู้คุมสอบหลัก",
    missingInviteNotice:
      "ลิงก์นี้ไม่มีรหัสเชิญ กรุณาสแกน QR โค้ดหรือใช้ลิงก์เชิญเต็มจากผู้คุมสอบหลัก",
    scanNewQrLink: "ไปหน้าหลักเพื่อสแกน QR",

    submitStudentAria: "ส่งเลขประจำตัวผู้เข้าสอบเข้าคิว",
    submitStudentBtnAria: "ส่งเข้าคิว",
    studentNumberAria: "เลขประจำตัวผู้เข้าสอบ",
    studentNumberPlaceholder: "เลขประจำตัวผู้เข้าสอบ",
    enterStudentError: "กรุณากรอกเลขประจำตัว",
    maxCharsError: "ไม่เกิน 32 ตัวอักษร",
    failedSubmitError: "ส่งข้อมูลไม่สำเร็จ",
    submitButton: "ส่งเข้าคิว",
    addingButton: "กำลังส่ง…",
    switchStaffTitle: "เปลี่ยนชื่อผู้ช่วย",
    switchStaffConfirm: "เปลี่ยนผู้ช่วย?",
    switchStaffNeedsInvite: "ต้องสแกน QR หรือใช้ลิงก์เชิญเพื่อเข้าใหม่",
    muteAlerts: "ปิดเสียงเตือน",
    unmuteAlerts: "เปิดเสียงเตือน",
    reconnectingStaffTitle: "กำลังเชื่อมต่อใหม่ งดส่งคิวชั่วคราว",
    reconnectingStaffBody:
      "คิวด้านล่างเป็นข้อมูลล่าสุดก่อนหลุดการเชื่อมต่อ ข้อมูลที่พิมพ์ไว้จะยังคงอยู่",
    addedStatus: "เพิ่มเข้าคิวแล้ว",

    pushOn: "เปิดแจ้งเตือน",
    pushOff: "แจ้งเตือน",
    pushBlocked: "ถูกบล็อก",
    pushOnTitle: "เปิดแจ้งเตือนพื้นหลังแล้ว (แตะเพื่อปิด)",
    pushOffTitle: "เปิดแจ้งเตือนเมื่อล็อกหน้าจอ/พับแอป",
    pushBlockedTitle: "การแจ้งเตือนถูกบล็อกในการตั้งค่าเบราว์เซอร์",
    testSound: "ทดสอบเสียง",
    testSoundTitle: "ทดสอบเสียงแจ้งเตือนในหน้านี้",
    iosHelpButton: "วิธีตั้งค่า iPhone",
    iosHelpTitle: "วิธีเปิดแจ้งเตือนบนหน้าจอล็อก iPhone",
    iosHelpHint:
      "iPhone (iOS 16.4 ขึ้นไป): กด แชร์ → เพิ่มไปยังหน้าจอโฮม เปิด ExamQ จากไอคอนหน้าจอโฮม แล้วเปิด Push และอนุญาตใน Settings → Notifications",
    pushUnsupported: "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบ Push",
    pushNotConfigured: "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า Push",
    pushJoinFirst: "กรุณาเข้าร่วมห้องสอบก่อนเปิดแจ้งเตือน",
    pushDeniedError: "การแจ้งเตือนถูกปิดกั้นในการตั้งค่าเบราว์เซอร์",
    pushDismissedError: "ยกเลิกการขอสิทธิ์แจ้งเตือน",
    pushIncompleteSubscription: "เบราว์เซอร์ส่งข้อมูลการสมัครแจ้งเตือนไม่ครบถ้วน",
    pushEnableFailed: "ไม่สามารถเปิดการแจ้งเตือนแบบ Push ได้",
    pushDisableFailed: "ไม่สามารถปิดการแจ้งเตือนแบบ Push ได้",
    pushTestNotReady: "ยังไม่ได้ตั้งค่า Push หรืออุปกรณ์นี้ยังไม่ได้เข้าร่วมห้องสอบ",
    pushTestAllowFirst: "กรุณาอนุญาตการแจ้งเตือนก่อนทดสอบบนอุปกรณ์นี้",
    pushTestNotSubscribed: "อุปกรณ์นี้ยังไม่ได้เปิดรับการแจ้งเตือนพื้นหลัง",
    pushTestFailed: "ทดสอบแจ้งเตือนบนหน้าจอล็อกไม่สำเร็จ",
    liveInThisTab: "แจ้งเตือนสดในแท็บนี้",
    testAlertRan: "ทดสอบแจ้งเตือนแล้ว หากไม่ได้ยินโปรดตรวจระดับเสียง",
    enableAlerts: "เปิดแจ้งเตือน",
    turnOffAlerts: "ปิดแจ้งเตือน",
    testLockScreen: "ทดสอบแจ้งเตือนหน้าจอล็อก",
    pushStatusPrefix: "แจ้งเตือน",
    pushStatusNotEnabled: "ยังไม่เปิด",
    pushStatusTestNeeded: "รอทดสอบ",
    pushStatusTestSent: "ทดสอบแล้ว",
    pushStatusUnavailable: "ไม่พร้อมใช้งาน",
    testLockScreenSent: "ระบบ Push รับการส่งแล้ว ลองล็อกหน้าจอเพื่อตรวจสอบ",
    wakeLockOn: "เปิดจอค้างไว้",
    wakeLockOff: "กันจอดับ",
    acknowledge: "รับทราบ",
    coveredBy: "รับเรื่องโดย",
    authorName: "ปิยกวิน สดสุ่น",
    authorRole: "ผู้พัฒนาและออกแบบระบบ",
    copyrightNotice: "© 2026 ปิยกวิน สดสุ่น",
    guideLabel: "คู่มือ",
    guideAria: "คู่มือ — เปิดคู่มือการใช้งาน",
    backToApp: "กลับหน้าหลัก",
    exportCsv: "ส่งออก CSV",
    exportCsvAria: "ส่งออก CSV — บันทึกคิวสอบ",
    undoBtn: "ย้อนกลับ",
    undoAria: "ย้อนกลับการกระทำล่าสุด",
    enlargeQr: "ขยาย QR",
    closeQrModal: "ปิดหน้าต่าง QR",
    scannerModalTitle: "สแกน QR เชิญผู้ช่วยคุมสอบ",
    waitingShort: "รอคิว",
    resumeSessionTitle: "กลับเข้าห้องสอบเดิมอัตโนมัติ",
    resumeBtn: "เข้าห้องต่อ",
    dismissRecentAria: "ลบรายการห้องสอบที่บันทึกไว้",
    backToSession: "กลับเข้าห้องสอบ",
    endRoomBtn: "ปิดห้อง",
    confirmEndRoom: "ยืนยันลบห้อง",
    autoExpireNote: "ห้องสอบจะถูกลบอัตโนมัติหลังไม่มีการใช้งาน 24 ชม.",

    timerButton: "เวลา",
    timerAria: "ตั้งค่าเวลาสอบ",
    qrButton: "QR",
    qrAria: "แชร์ QR โค้ด",
    staffButtonAria: "ผู้ช่วยที่เข้าร่วม",
    clearSessionAria: "ล้างข้อมูลคิว",
    clearSessionLabel: "ล้างข้อมูลคิว",
    roomToolsTitle: "จัดการห้องสอบ",
    dangerZoneLabel: "การดำเนินการที่ลบข้อมูล",
    jumpToQueueHint: "ไปยังคิว",
    jumpToSectionLabel: "ข้ามไปยังหัวข้อ",
    forceClear: "บังคับล้าง",
    confirmClear: "ยืนยันล้างคิว",
    setupStep1Title: "ขั้นตอน 1/2 · ตั้งเวลาสอบ",
    setupStep1Body: "กำหนดเวลาเริ่มและระยะเวลาสอบก่อนเปิดคิว",
    setupStep1Btn: "ตั้งเวลาสอบ",
    setupStep2Title: "ขั้นตอน 2/2 · เชิญผู้ช่วยคุมสอบ",
    setupStep2Body: "แชร์ QR หรือลิงก์ให้ผู้ช่วย ขั้นตอนนี้จะหายไปเมื่อมีผู้ช่วยเข้าร่วม",
    setupStep2Btn: "เชิญผู้ช่วย",
    timerDrawerTitle: "ตั้งเวลาสอบ",
    closeTimerAria: "ปิดตั้งเวลาสอบ",
    startTimeLabel: "เวลาเริ่มสอบ",
    setStartNow: "ตั้งเริ่ม = ตอนนี้",
    setStartNowAria: "ตั้งเวลาเริ่มเป็นตอนนี้",
    durationMinLabel: "ระยะเวลา (นาที)",
    offsetMinLabel: "ชดเชยเวลา (นาที)",
    blocksLegend: "ช่วงงดขอเข้าห้องน้ำ",
    blockFirstLabel: "งดช่วงต้น (นาที)",
    blockLastLabel: "งดช่วงท้าย (นาที)",
    blocksZeroHint: "0 คือไม่งด",
    normalWindowLabel: "ช่วงเปิดรับคิวปกติ:",
    resetBlocksBtn: "คืนค่า 30 / 20",
    confirmOverrideOnlyLabel:
      "ช่วงงดครอบคลุมเวลาสอบทั้งหมด ยืนยันเปิดใช้เฉพาะผู้คุมสอบหลักเท่านั้น",
    saveExamConfig: "บันทึกเวลาสอบ",
    saveExamConfigAria: "บันทึกเวลาสอบ",
    savingConfig: "กำลังบันทึก…",
    timerSaved: "บันทึกเวลาสอบแล้ว",
    invalidStartTimeError: "กรุณากรอกเวลาเริ่มสอบให้ถูกต้อง",
    invalidDurationError: "กรุณากรอกจำนวนเต็มอย่างน้อย 1 นาที",
    invalidBlockMinutesError: "กรุณากรอกจำนวนเต็มระหว่าง 0 ถึง 180 นาที",
    confirmNoWindowError: "กรุณายืนยันว่าไม่มีช่วงขอเข้าห้องน้ำปกติก่อนบันทึก",
    invalidOffsetError: "ค่าชดเชยเวลาต้องเป็นตัวเลข",
    sessionClearedStatus: "ล้างข้อมูลคิวแล้ว",
    staffDrawerTitle: "ผู้ช่วยที่ลงชื่อแล้ว",
    closeStaffAria: "ปิดรายชื่อผู้ช่วย",
    noStaffJoined: "ยังไม่มีผู้ช่วยเข้าร่วม",
    quickAddLabel: "เพิ่มด่วน",
    overrideLabel: "กรณีพิเศษ",
    controllerOverrideAria: "กรณีพิเศษ (ข้ามช่วงงด)",
    addAndEnterBtn: "เพิ่มและเข้าเลย",
    addToQueueBtn: "เพิ่มเข้าคิว",
    addStudentBtnAria: "เพิ่มเข้าคิว",
    addingBtn: "กำลังเพิ่ม…",
    outPrefix: "อยู่ในห้องน้ำ:",

    shareStaffJoin: "แชร์ลิงก์ผู้ช่วย",
    staffJoinLinkAria: "ลิงก์เข้าร่วมสำหรับผู้ช่วย",
    copyLinkAria: "คัดลอกลิงก์",
    linkCopiedAria: "คัดลอกลิงก์แล้ว",
    rotateInviteAria: "เปลี่ยนลิงก์เชิญใหม่",
    copyManualFallback: "ไม่สามารถคัดลอกอัตโนมัติได้ เลือกลิงก์ไว้ให้คัดลอกแล้ว",
    copied: "คัดลอกแล้ว",
    copyLink: "คัดลอก",
    rotating: "กำลังเปลี่ยน…",
    newLink: "ลิงก์ใหม่",

    maleQueueTitle: "ชาย",
    femaleQueueTitle: "หญิง",
    maleQueueAria: "คิวชาย",
    femaleQueueAria: "คิวหญิง",
    inBathroom: "กำลังเข้าห้องน้ำ",
    vacant: "ว่าง",
    markReturned: "กลับแล้ว",
    markReturnedAria: "กลับแล้ว",
    enter: "เข้า",
    enterBathroomAria: "เข้าห้องน้ำ",
    fifoEnterDisabledHint: "เลื่อนขึ้นลำดับที่ 1 หรือเปิดกรณีพิเศษเพื่ออนุญาตข้ามคิว",
    moveUpAria: "เลื่อนขึ้น",
    moveDownAria: "เลื่อนลง",
    removeAria: "นำออก",
    emptyQueue: "ไม่มีคิว",
    historyLabel: "ประวัติ",
    returnedStatus: "กลับแล้ว",
    removedStatus: "นำออกแล้ว",
    waitingCount: "คนรอ",
    waitingBadge: "รอคิว",
    moreWaiting: "คนรอเพิ่มเติม",

    nextUp: "คิวถัดไป",
    dismissAlertAria: "ปิดการแจ้งเตือน",

    sessionNotFoundTitle: "ไม่พบห้องสอบ",
    sessionNotFoundBody: "ลิงก์หมดอายุหรือรหัสไม่ถูกต้อง",
    storageWarningController: "การรีเฟรชหน้าอาจทำให้สิทธิ์ผู้คุมสอบหลักหลุด",
    storageWarningStaff: "การรีเฟรชหน้าจะต้องลงชื่อเข้าร่วมใหม่",
    startNewSession: "สร้างห้องสอบใหม่",
    backHome: "หน้าหลัก",
  },
};
