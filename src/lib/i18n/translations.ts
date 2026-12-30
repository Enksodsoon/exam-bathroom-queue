export type Locale = "en" | "th";

export interface Translations {
  // Common
  appName: string;
  bathroomQueue: string;
  controller: string;
  staff: string;
  member: string;
  male: string;
  female: string;
  back: string;
  cancel: string;
  close: string;
  confirm: string;
  save: string;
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
  homeAria: string;

  // Home — Open Rooms & 6-char Code
  homeTitle: string;
  hallClockLabel: string;
  activeRoomsMetric: string;
  proctorsOnDutyMetric: string;
  lanesActiveMetric: string;
  waitingQueueMetric: string;
  commandDockLabel: string;
  newRoomBtn: string;
  newExamRoomBtn: string;
  createExamAria: string;
  starting: string;
  unableToStart: string;
  roomCodePlaceholder: string;
  roomCodeAria: string;
  roomCodeError: string;
  joinSessionAria: string;
  joinButton: string;
  openRoomsTitle: string;
  refreshRoomsAria: string;
  updatedAtPrefix: string;
  staleBadge: string;
  roomsErrorTitle: string;
  roomsErrorBody: string;
  retryBtn: string;
  noOpenRooms: string;
  emptyStep1Title: string;
  emptyStep1Desc: string;
  emptyStep2Title: string;
  emptyStep2Desc: string;
  emptyStep3Title: string;
  emptyStep3Desc: string;
  createFirstRoomBtn: string;
  notScheduledShort: string;
  roomsLoading: string;
  openRoomBtn: string;
  controllerBadge: string;
  dismissRecentAria: string;
  inUseShort: string;
  waitingShort: string;
  proctorsCountLabel: string;

  // QR Scanner
  scanQrCode: string;
  closeQrScanner: string;
  qrScannerStarting: string;
  cameraPreviewAria: string;
  qrScannerHint: string;
  qrScannerNoCamera: string;
  qrScannerBlocked: string;
  qrScannerNotExamQ: string;
  scannerModalTitle: string;

  // Proctor Name (Ask Once, Remember Forever)
  proctorNameTitle: string;
  yourNameAria: string;
  yourNamePlaceholder: string;
  continueBtn: string;
  joining: string;
  autoJoiningAs: string;
  enterNameError: string;
  maxLabelCharsError: string;
  failedJoinError: string;
  editNameAria: string;
  editNameTitle: string;
  controllerKeyInvalidNotice: string;
  backToHomeLink: string;

  // Onboarding Wizard (2-step)
  wizardStep1: string;
  wizardStep2: string;
  wizardSetupHeading: string;
  wizardShareHeading: string;
  wizardContinueBtn: string;
  wizardStartMonitoringBtn: string;
  roomNameLabel: string;
  roomNamePlaceholder: string;
  editRoomNameAria: string;
  examDateLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  setStartNow: string;
  setStartNowAria: string;
  durationMinLabel: string;
  offsetMinLabel: string;
  noToiletStartLabel: string;
  noToiletEndLabel: string;
  openWindowSummary: string;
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

  // Share Panel (QR + 6-Char Code, NO raw URL)
  shareRoomTitle: string;
  roomCodeLabel: string;
  copyCodeAria: string;
  codeCopiedAria: string;
  copied: string;
  copyCode: string;
  copyCodeError: string;
  enlargeQr: string;
  closeQrModal: string;
  joinedMembersCount: string;

  // Monitoring & Queue Actions
  submitStudentAria: string;
  submitStudentBtnAria: string;
  studentNumberAria: string;
  studentNumberPlaceholder: string;
  enterStudentError: string;
  maxCharsError: string;
  failedSubmitError: string;
  submitButton: string;
  addingButton: string;
  addedStatus: string;
  preRegisteredNotice: string;
  reconnectingStaffTitle: string;
  reconnectingStaffBody: string;

  // Confirm Go outside window
  confirmGoTitle: string;
  confirmGoBody: string;
  confirmGoBtn: string;

  // Queue Column
  maleQueueAria: string;
  femaleQueueAria: string;
  inBathroom: string;
  vacant: string;
  backBtn: string;
  markReturnedAria: string;
  goBtn: string;
  enterBathroomAria: string;
  occupiedTooltip: string;
  occupiedError: string;
  staleActionError: string;
  actionFailedError: string;
  editEntryAria: string;
  cancelEntryAria: string;
  moveUpAria: string;
  moveDownAria: string;
  emptyQueue: string;
  historyLabel: string;
  returnedStatus: string;
  removedStatus: string;
  repeatVisitTooltip: string;

  // Notifications & Bell Popover
  notificationsAria: string;
  alertsLabel: string;
  alertsOn: string;
  alertsMuted: string;
  muteAlerts: string;
  unmuteAlerts: string;
  soundChimeLabel: string;
  soundChimeOn: string;
  soundChimeOff: string;
  backgroundPushLabel: string;
  pushOn: string;
  pushOff: string;
  pushBlocked: string;
  pushUnavailable: string;
  testLockScreen: string;
  testLockScreenSent: string;
  iosTipShort: string;
  iosHelpHint: string;
  dismissTipAria: string;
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

  // Alert Banner
  nextUp: string;
  acknowledge: string;
  coveredBy: string;
  dismissAlertAria: string;

  // Controller Toolbar & Room Management
  scheduleAria: string;
  scheduleModalTitle: string;
  qrAria: string;
  membersAria: string;
  membersPopoverTitle: string;
  noStaffJoined: string;
  undoBtn: string;
  undoAria: string;
  exportExcel: string;
  exportExcelAria: string;
  exportCsv: string;
  exportCsvAria: string;
  exporting: string;
  exportFailedError: string;
  deleteRoomAria: string;
  deleteRoomPrompt: string;
  deleteRoomPlaceholder: string;
  deleteRoomMismatch: string;
  deleteRoomFailed: string;
  deletingRoom: string;
  clearQueueLabel: string;
  clearSessionAria: string;
  confirmClear: string;
  forceClear: string;
  sessionClearedStatus: string;
  endRoomBtn: string;
  confirmEndRoom: string;
  outPrefix: string;
  roomToolsTitle: string;
  autoExpireNote: string;

  // Guide & Footer
  authorName: string;
  authorRole: string;
  copyrightNotice: string;
  guideLabel: string;
  guideAria: string;
  backToApp: string;
  backToSession: string;
  jumpToSectionLabel: string;
  enlargeScreenshotAria: string;
  closeLightboxAria: string;
  zoomHint: string;

  // Errors & Recovery
  sessionNotFoundTitle: string;
  sessionNotFoundBody: string;
  storageWarningController: string;
  storageWarningStaff: string;
  backHome: string;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    appName: "ExamQ",
    bathroomQueue: "Exam Bathroom Queue",
    controller: "Controller",
    staff: "Member",
    member: "Member",
    male: "Male",
    female: "Female",
    back: "Back",
    cancel: "Cancel",
    close: "Close",
    confirm: "Confirm",
    save: "Save",
    loading: "Loading",
    connectingLabel: "Connecting…",
    liveSync: "Live",
    reconnecting: "Reconnecting…",
    reconnectingShort: "Reconnecting",
    reconnectingNotice: "Reconnecting. Queue may be out of date.",
    switchToDark: "Dark mode",
    switchToLight: "Light mode",
    switchLanguageLabel: "ไทย — Switch to Thai",
    skipToContent: "Skip to main content",
    homeAria: "Open rooms",

    homeTitle: "Open Exam Rooms",
    hallClockLabel: "Hall Clock",
    activeRoomsMetric: "Active rooms",
    proctorsOnDutyMetric: "Proctors",
    lanesActiveMetric: "In use",
    waitingQueueMetric: "Waiting",
    commandDockLabel: "Join or create an exam room",
    newRoomBtn: "New Room",
    newExamRoomBtn: "New Exam Room",
    createExamAria: "Create Exam Room",
    starting: "Creating…",
    unableToStart: "Could not create room.",
    roomCodePlaceholder: "6-char code or link",
    roomCodeAria: "Room code",
    roomCodeError: "Enter a 6-character room code.",
    joinSessionAria: "Join Room",
    joinButton: "Join",
    openRoomsTitle: "Open Rooms",
    refreshRoomsAria: "Refresh open rooms",
    updatedAtPrefix: "Updated",
    staleBadge: "Stale",
    roomsErrorTitle: "Unable to load live rooms",
    roomsErrorBody: "Check your connection and retry. Previously loaded rooms stay visible below.",
    retryBtn: "Retry",
    noOpenRooms: "No open rooms yet.",
    emptyStep1Title: "Create room",
    emptyStep1Desc: "Set hall name, exam hours & no-toilet bands.",
    emptyStep2Title: "Share 6-char QR",
    emptyStep2Desc: "Proctors scan once; their name stays remembered.",
    emptyStep3Title: "Quiet M/F queue",
    emptyStep3Desc: "Live occupancy, FIFO alerts & instant handoff.",
    createFirstRoomBtn: "Create First Room",
    notScheduledShort: "Schedule not set",
    roomsLoading: "Loading rooms…",
    openRoomBtn: "Open",
    controllerBadge: "Host",
    dismissRecentAria: "Forget saved access on this device",
    inUseShort: "In use",
    waitingShort: "waiting",
    proctorsCountLabel: "staff",

    scanQrCode: "Scan QR",
    closeQrScanner: "Close scanner",
    qrScannerStarting: "Starting camera…",
    cameraPreviewAria: "Camera preview",
    qrScannerHint: "Point at the room QR code.",
    qrScannerNoCamera: "Camera unavailable. Type the 6-char code instead.",
    qrScannerBlocked: "Camera blocked. Type the 6-char code instead.",
    qrScannerNotExamQ: "Not an ExamQ room code.",
    scannerModalTitle: "Scan Room QR",

    proctorNameTitle: "Your Name",
    yourNameAria: "Your name or row",
    yourNamePlaceholder: "Name or row (e.g. Row A)",
    continueBtn: "Continue",
    joining: "Joining…",
    autoJoiningAs: "Joining as",
    enterNameError: "Enter your name.",
    maxLabelCharsError: "Max 40 characters.",
    failedJoinError: "Could not join room.",
    editNameAria: "Edit your name",
    editNameTitle: "Your name",
    controllerKeyInvalidNotice: "Host link expired. Ask the host for access.",
    backToHomeLink: "Open Rooms",

    wizardStep1: "Setup",
    wizardStep2: "Share",
    wizardSetupHeading: "Room & Exam Schedule",
    wizardShareHeading: "Invite Proctors",
    wizardContinueBtn: "Continue",
    wizardStartMonitoringBtn: "Start Monitoring",
    roomNameLabel: "Room name",
    roomNamePlaceholder: "Hall 302 · Optional",
    editRoomNameAria: "Edit room name",
    examDateLabel: "Date",
    startTimeLabel: "Start",
    endTimeLabel: "End",
    setStartNow: "Now",
    setStartNowAria: "Set start time to now",
    durationMinLabel: "Duration",
    offsetMinLabel: "Test clock offset (min)",
    noToiletStartLabel: "No-toilet start",
    noToiletEndLabel: "No-toilet end",
    openWindowSummary: "Open window",
    resetBlocksBtn: "30 / 20",
    confirmOverrideOnlyLabel: "Confirm: no open bathroom window during exam.",
    saveExamConfig: "Save Schedule",
    saveExamConfigAria: "Save Schedule",
    savingConfig: "Saving…",
    timerSaved: "Schedule saved.",
    invalidStartTimeError: "Choose a valid date and start time.",
    invalidDurationError: "Duration must be at least 1 minute.",
    invalidBlockMinutesError: "Band must be 0 to 1440 min.",
    confirmNoWindowError: "Confirm override-only schedule before saving.",
    invalidOffsetError: "Offset must be a number.",

    shareRoomTitle: "Share Room",
    roomCodeLabel: "Room code",
    copyCodeAria: "Copy room code",
    codeCopiedAria: "Code copied",
    copied: "Copied",
    copyCode: "Copy",
    copyCodeError: "Clipboard blocked — select the 6-character code above to copy manually.",
    enlargeQr: "Enlarge QR",
    closeQrModal: "Close QR",
    joinedMembersCount: "joined",

    submitStudentAria: "Add student to queue",
    submitStudentBtnAria: "Add Student",
    studentNumberAria: "Student number",
    studentNumberPlaceholder: "Student #",
    enterStudentError: "Enter student #.",
    maxCharsError: "Max 32 characters.",
    failedSubmitError: "Could not add student.",
    submitButton: "Add",
    addingButton: "Adding…",
    addedStatus: "added",
    preRegisteredNotice: "Not bathroom time yet — added to queue.",
    reconnectingStaffTitle: "Reconnecting…",
    reconnectingStaffBody: "Last synced queue shown below.",

    confirmGoTitle: "Not bathroom time yet",
    confirmGoBody: "Let this student go anyway?",
    confirmGoBtn: "Confirm Go",

    maleQueueAria: "Male Queue",
    femaleQueueAria: "Female Queue",
    inBathroom: "In bathroom",
    vacant: "Vacant",
    backBtn: "Back",
    markReturnedAria: "Mark Returned",
    goBtn: "Go",
    enterBathroomAria: "Enter Bathroom",
    occupiedTooltip: "Bathroom occupied",
    occupiedError: "Bathroom is currently occupied. Wait until the student returns.",
    staleActionError: "Reconnecting — wait for live sync before updating the queue.",
    actionFailedError: "Could not update entry. Please retry.",
    editEntryAria: "Edit student",
    cancelEntryAria: "Cancel entry",
    moveUpAria: "Move Up",
    moveDownAria: "Move Down",
    emptyQueue: "Empty",
    historyLabel: "History",
    returnedStatus: "Returned",
    removedStatus: "Cancelled",
    repeatVisitTooltip: "Previous visits",

    notificationsAria: "Notifications",
    alertsLabel: "Banner & vibration",
    alertsOn: "On",
    alertsMuted: "Muted",
    muteAlerts: "Mute Alerts",
    unmuteAlerts: "Unmute Alerts",
    soundChimeLabel: "Sound chime",
    soundChimeOn: "On",
    soundChimeOff: "Quiet",
    backgroundPushLabel: "Lock-screen push",
    pushOn: "Active",
    pushOff: "Off",
    pushBlocked: "Blocked",
    pushUnavailable: "Unavailable",
    testLockScreen: "Test push",
    testLockScreenSent: "Test push sent — lock phone to verify.",
    iosTipShort: "iPhone: tap Share → Add to Home Screen for lock-screen alerts.",
    iosHelpHint: "iOS 16.4+: Share → Add to Home Screen, then open ExamQ from Home Screen.",
    dismissTipAria: "Dismiss tip",
    pushUnsupported: "Push not supported in this browser.",
    pushNotConfigured: "Push not configured on server.",
    pushJoinFirst: "Join room first.",
    pushDeniedError: "Notifications blocked in browser settings.",
    pushDismissedError: "Notification prompt dismissed.",
    pushIncompleteSubscription: "Incomplete push subscription.",
    pushEnableFailed: "Could not enable push.",
    pushDisableFailed: "Could not disable push.",
    pushTestNotReady: "Push not ready on this device.",
    pushTestAllowFirst: "Allow notifications first.",
    pushTestNotSubscribed: "Device not subscribed to push.",
    pushTestFailed: "Test push failed.",

    nextUp: "Next",
    acknowledge: "Ack",
    coveredBy: "Covered by",
    dismissAlertAria: "Dismiss",

    scheduleAria: "Exam Schedule",
    scheduleModalTitle: "Exam Schedule",
    qrAria: "Share Room Code & QR",
    membersAria: "Room Members",
    membersPopoverTitle: "Members",
    noStaffJoined: "No members yet.",
    undoBtn: "Undo",
    undoAria: "Undo last action",
    exportExcel: "Export Excel (บส. 06)",
    exportExcelAria: "Export Excel (บส. 06)",
    exportCsv: "CSV",
    exportCsvAria: "Export raw CSV",
    exporting: "Exporting…",
    exportFailedError: "Could not download export. Please try again.",
    deleteRoomAria: "Delete room",
    deleteRoomPrompt: "Type room code to delete",
    deleteRoomPlaceholder: "Room code",
    deleteRoomMismatch: "Room code does not match.",
    deleteRoomFailed: "Could not delete room.",
    deletingRoom: "Deleting…",
    clearQueueLabel: "Clear Queue",
    clearSessionAria: "Clear Queue",
    confirmClear: "Confirm Clear",
    forceClear: "Force Clear",
    sessionClearedStatus: "Queue cleared.",
    endRoomBtn: "End Room",
    confirmEndRoom: "Delete Room",
    outPrefix: "Out:",
    roomToolsTitle: "Room",
    autoExpireNote: "Auto-deletes after 72h inactive.",

    authorName: "Piyakawin Sodsoon",
    authorRole: "Creator",
    copyrightNotice: "© 2026 Piyakawin Sodsoon",
    guideLabel: "Guide",
    guideAria: "Guide — User Manual",
    backToApp: "Home",
    backToSession: "Back to Room",
    jumpToSectionLabel: "Sections",
    enlargeScreenshotAria: "Enlarge screenshot",
    closeLightboxAria: "Close image preview",
    zoomHint: "Zoom",

    sessionNotFoundTitle: "Room Not Found",
    sessionNotFoundBody: "This room has ended or the code is invalid.",
    storageWarningController: "Reloading may clear host access.",
    storageWarningStaff: "Reloading will rejoin with your name.",
    backHome: "Open Rooms",
  },
  th: {
    appName: "ExamQ",
    bathroomQueue: "คิวเข้าห้องน้ำห้องสอบ",
    controller: "ผู้คุมหลัก",
    staff: "ผู้ช่วย",
    member: "ผู้ช่วย",
    male: "ชาย",
    female: "หญิง",
    back: "กลับ",
    cancel: "ยกเลิก",
    close: "ปิด",
    confirm: "ยืนยัน",
    save: "บันทึก",
    loading: "กำลังโหลด",
    connectingLabel: "กำลังเชื่อมต่อ…",
    liveSync: "ซิงค์สด",
    reconnecting: "กำลังเชื่อมต่อใหม่…",
    reconnectingShort: "เชื่อมต่อใหม่",
    reconnectingNotice: "กำลังเชื่อมต่อใหม่ ข้อมูลคิวอาจล่าช้า",
    switchToDark: "โหมดมืด",
    switchToLight: "โหมดสว่าง",
    switchLanguageLabel: "EN — สลับเป็นภาษาอังกฤษ",
    skipToContent: "ข้ามไปยังเนื้อหาหลัก",
    homeAria: "รายการห้องสอบ",

    homeTitle: "ห้องสอบที่เปิดอยู่",
    hallClockLabel: "เวลาห้องสอบ",
    activeRoomsMetric: "ห้องที่เปิด",
    proctorsOnDutyMetric: "ผู้คุมสอบ",
    lanesActiveMetric: "กำลังเข้าใช้",
    waitingQueueMetric: "รอคิว",
    commandDockLabel: "เข้าห้องหรือสร้างห้องสอบใหม่",
    newRoomBtn: "สร้างห้อง",
    newExamRoomBtn: "สร้างห้องสอบใหม่",
    createExamAria: "สร้างห้องสอบใหม่",
    starting: "กำลังสร้าง…",
    unableToStart: "สร้างห้องไม่สำเร็จ",
    roomCodePlaceholder: "รหัสห้อง 6 หลัก หรือวางลิงก์",
    roomCodeAria: "รหัสห้องสอบ",
    roomCodeError: "กรอกรหัสห้อง 6 ตัวอักษร",
    joinSessionAria: "เข้าห้องสอบ",
    joinButton: "เข้าห้อง",
    openRoomsTitle: "ห้องที่เปิดอยู่",
    refreshRoomsAria: "รีเฟรชรายการห้อง",
    updatedAtPrefix: "อัปเดต",
    staleBadge: "ข้อมูลเก่า",
    roomsErrorTitle: "โหลดรายการห้องไม่สำเร็จ",
    roomsErrorBody: "ตรวจสอบการเชื่อมต่อแล้วลองใหม่ หากเคยโหลดห้องไว้จะยังแสดงด้านล่าง",
    retryBtn: "ลองใหม่",
    noOpenRooms: "ยังไม่มีห้องสอบที่เปิดอยู่",
    emptyStep1Title: "สร้างห้องสอบ",
    emptyStep1Desc: "ตั้งชื่อห้อง เวลาสอบ และช่วงงดเข้าห้องน้ำ",
    emptyStep2Title: "แชร์รหัส 6 หลักและ QR",
    emptyStep2Desc: "ผู้ช่วยสแกนครั้งเดียว ระบบจำชื่อให้ตลอด",
    emptyStep3Title: "คิวชาย/หญิงแบบเงียบ",
    emptyStep3Desc: "ดูสถานะว่าง/เข้าอยู่ พร้อมแจ้งเตือนคิวถัดไป",
    createFirstRoomBtn: "สร้างห้องสอบแรก",
    notScheduledShort: "ยังไม่ตั้งเวลาสอบ",
    roomsLoading: "กำลังโหลดรายการห้อง…",
    openRoomBtn: "เปิด",
    controllerBadge: "ผู้คุมหลัก",
    dismissRecentAria: "ล้างสิทธิ์ที่บันทึกไว้ในเครื่องนี้",
    inUseShort: "เข้าอยู่",
    waitingShort: "รอคิว",
    proctorsCountLabel: "คน",

    scanQrCode: "สแกน QR",
    closeQrScanner: "ปิดกล้องสแกน",
    qrScannerStarting: "กำลังเปิดกล้อง…",
    cameraPreviewAria: "ภาพจากกล้อง",
    qrScannerHint: "เล็งไปที่ QR โค้ดของห้องสอบ",
    qrScannerNoCamera: "ใช้กล้องไม่ได้ ให้พิมพ์รหัส 6 หลักแทน",
    qrScannerBlocked: "ไม่ได้รับอนุญาตใช้กล้อง ให้พิมพ์รหัส 6 หลักแทน",
    qrScannerNotExamQ: "ไม่ใช่ QR ห้องสอบของ ExamQ",
    scannerModalTitle: "สแกน QR ห้องสอบ",

    proctorNameTitle: "ชื่อของคุณ",
    yourNameAria: "ชื่อหรือแถวของคุณ",
    yourNamePlaceholder: "ชื่อหรือแถว (เช่น แถว A)",
    continueBtn: "ถัดไป",
    joining: "กำลังเข้าห้อง…",
    autoJoiningAs: "กำลังเข้าห้องในชื่อ",
    enterNameError: "กรุณากรอกชื่อ",
    maxLabelCharsError: "ไม่เกิน 40 ตัวอักษร",
    failedJoinError: "เข้าห้องไม่สำเร็จ",
    editNameAria: "แก้ไขชื่อของคุณ",
    editNameTitle: "ชื่อของคุณ",
    controllerKeyInvalidNotice: "สิทธิ์ผู้คุมหลักหมดอายุ กรุณาขอลิงก์ใหม่",
    backToHomeLink: "รายการห้อง",

    wizardStep1: "ตั้งค่า",
    wizardStep2: "แชร์ห้อง",
    wizardSetupHeading: "ชื่อห้องและเวลาสอบ",
    wizardShareHeading: "เชิญผู้ช่วยคุมสอบ",
    wizardContinueBtn: "ถัดไป",
    wizardStartMonitoringBtn: "เริ่มดูแลคิว",
    roomNameLabel: "ชื่อห้องสอบ",
    roomNamePlaceholder: "ห้อง 302 · ไม่บังคับ",
    editRoomNameAria: "แก้ไขชื่อห้อง",
    examDateLabel: "วันที่",
    startTimeLabel: "เริ่มสอบ",
    endTimeLabel: "สิ้นสุด",
    setStartNow: "ตอนนี้",
    setStartNowAria: "ตั้งเวลาเริ่มเป็นตอนนี้",
    durationMinLabel: "ระยะเวลา",
    offsetMinLabel: "ชดเชยเวลาทดสอบ (นาที)",
    noToiletStartLabel: "งดช่วงต้น",
    noToiletEndLabel: "งดช่วงท้าย",
    openWindowSummary: "ช่วงเปิดรับคิว",
    resetBlocksBtn: "30 / 20",
    confirmOverrideOnlyLabel: "ยืนยัน: ไม่มีช่วงเปิดให้เข้าห้องน้ำปกติ",
    saveExamConfig: "บันทึกเวลาสอบ",
    saveExamConfigAria: "บันทึกเวลาสอบ",
    savingConfig: "กำลังบันทึก…",
    timerSaved: "บันทึกเวลาสอบแล้ว",
    invalidStartTimeError: "กรุณาเลือกวันที่และเวลาเริ่มให้ถูกต้อง",
    invalidDurationError: "ระยะเวลาต้องอย่างน้อย 1 นาที",
    invalidBlockMinutesError: "ช่วงงดต้องอยู่ระหว่าง 0–1440 นาที",
    confirmNoWindowError: "กรุณายืนยันก่อนบันทึก",
    invalidOffsetError: "ค่าชดเชยต้องเป็นตัวเลข",

    shareRoomTitle: "แชร์ห้องสอบ",
    roomCodeLabel: "รหัสห้อง",
    copyCodeAria: "คัดลอกรหัสห้อง",
    codeCopiedAria: "คัดลอกรหัสแล้ว",
    copied: "คัดลอกแล้ว",
    copyCode: "คัดลอก",
    copyCodeError: "คัดลอกอัตโนมัติไม่ได้ — แตะเลือกรหัส 6 หลักด้านบนเพื่อคัดลอกเอง",
    enlargeQr: "ขยาย QR",
    closeQrModal: "ปิด QR",
    joinedMembersCount: "เข้าร่วมแล้ว",

    submitStudentAria: "เพิ่มผู้เข้าสอบลงคิว",
    submitStudentBtnAria: "เพิ่มเข้าคิว",
    studentNumberAria: "เลขประจำตัวผู้เข้าสอบ",
    studentNumberPlaceholder: "เลขผู้เข้าสอบ",
    enterStudentError: "กรอกเลขผู้เข้าสอบ",
    maxCharsError: "ไม่เกิน 32 ตัวอักษร",
    failedSubmitError: "เพิ่มคิวไม่สำเร็จ",
    submitButton: "เพิ่ม",
    addingButton: "กำลังเพิ่ม…",
    addedStatus: "เพิ่มแล้ว",
    preRegisteredNotice: "ยังไม่ถึงเวลาเข้าห้องน้ำ — เพิ่มลงคิวรอไว้แล้ว",
    reconnectingStaffTitle: "กำลังเชื่อมต่อใหม่…",
    reconnectingStaffBody: "แสดงคิวล่าสุดที่ซิงค์ไว้",

    confirmGoTitle: "ยังไม่ถึงเวลาเข้าห้องน้ำ",
    confirmGoBody: "ยืนยันให้เข้าห้องน้ำตอนนี้หรือไม่?",
    confirmGoBtn: "ยืนยันให้เข้า",

    maleQueueAria: "คิวชาย",
    femaleQueueAria: "คิวหญิง",
    inBathroom: "กำลังเข้าห้องน้ำ",
    vacant: "ว่าง",
    backBtn: "กลับแล้ว",
    markReturnedAria: "กลับแล้ว",
    goBtn: "เข้า",
    enterBathroomAria: "เข้าห้องน้ำ",
    occupiedTooltip: "ห้องน้ำไม่ว่าง",
    occupiedError: "ห้องน้ำไม่ว่าง กรุณารอให้ผู้เข้าสอบคนก่อนกลับมา",
    staleActionError: "กำลังเชื่อมต่อใหม่ — รอซิงค์ข้อมูลล่าสุดก่อนปรับคิว",
    actionFailedError: "อัปเดตคิวไม่สำเร็จ กรุณาลองใหม่",
    editEntryAria: "แก้ไขข้อมูลผู้เข้าสอบ",
    cancelEntryAria: "ยกเลิกคิว",
    moveUpAria: "เลื่อนขึ้น",
    moveDownAria: "เลื่อนลง",
    emptyQueue: "ว่าง",
    historyLabel: "ประวัติ",
    returnedStatus: "กลับแล้ว",
    removedStatus: "ยกเลิกแล้ว",
    repeatVisitTooltip: "จำนวนครั้งก่อนหน้า",

    notificationsAria: "การแจ้งเตือน",
    alertsLabel: "แถบเตือนและสั่น",
    alertsOn: "เปิด",
    alertsMuted: "ปิดชั่วคราว",
    muteAlerts: "ปิดการแจ้งเตือน",
    unmuteAlerts: "เปิดการแจ้งเตือน",
    soundChimeLabel: "เสียงเตือน",
    soundChimeOn: "เปิดเสียง",
    soundChimeOff: "เงียบ",
    backgroundPushLabel: "แจ้งเตือนหน้าจอล็อก",
    pushOn: "เปิดอยู่",
    pushOff: "ปิด",
    pushBlocked: "ถูกบล็อก",
    pushUnavailable: "ไม่พร้อมใช้งาน",
    testLockScreen: "ทดสอบ Push",
    testLockScreenSent: "ส่งทดสอบแล้ว — ลองล็อกหน้าจอเพื่อตรวจสอบ",
    iosTipShort: "iPhone: แตะ แชร์ → เพิ่มไปยังหน้าจอโฮม เพื่อรับแจ้งเตือนหน้าจอล็อก",
    iosHelpHint: "iOS 16.4+: แชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิด ExamQ จากไอคอนหน้าจอโฮม",
    dismissTipAria: "ปิดคำแนะนำ",
    pushUnsupported: "เบราว์เซอร์นี้ไม่รองรับ Push",
    pushNotConfigured: "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า Push",
    pushJoinFirst: "เข้าห้องสอบก่อนเปิดแจ้งเตือน",
    pushDeniedError: "การแจ้งเตือนถูกบล็อกในเบราว์เซอร์",
    pushDismissedError: "ยกเลิกการขอสิทธิ์แจ้งเตือน",
    pushIncompleteSubscription: "ข้อมูลการสมัครแจ้งเตือนไม่ครบ",
    pushEnableFailed: "เปิด Push ไม่สำเร็จ",
    pushDisableFailed: "ปิด Push ไม่สำเร็จ",
    pushTestNotReady: "Push ยังไม่พร้อมบนอุปกรณ์นี้",
    pushTestAllowFirst: "กรุณาอนุญาตแจ้งเตือนก่อนทดสอบ",
    pushTestNotSubscribed: "ยังไม่ได้สมัครรับแจ้งเตือนพื้นหลัง",
    pushTestFailed: "ทดสอบแจ้งเตือนไม่สำเร็จ",

    nextUp: "คิวถัดไป",
    acknowledge: "รับทราบ",
    coveredBy: "รับเรื่องโดย",
    dismissAlertAria: "ปิด",

    scheduleAria: "เวลาสอบ",
    scheduleModalTitle: "ตั้งเวลาสอบ",
    qrAria: "แชร์รหัสห้องและ QR",
    membersAria: "ผู้ช่วยในห้อง",
    membersPopoverTitle: "สมาชิกในห้อง",
    noStaffJoined: "ยังไม่มีผู้ช่วยเข้าร่วม",
    undoBtn: "ย้อนกลับ",
    undoAria: "ย้อนกลับล่าสุด",
    exportExcel: "ส่งออก Excel (บส. 06)",
    exportExcelAria: "ส่งออกไฟล์ Excel (แบบ บส. 06)",
    exportCsv: "CSV",
    exportCsvAria: "ส่งออก CSV (ข้อมูลดิบ)",
    exporting: "กำลังส่งออก…",
    exportFailedError: "ส่งออกไฟล์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
    deleteRoomAria: "ลบห้องสอบ",
    deleteRoomPrompt: "พิมพ์รหัสห้องเพื่อยืนยันการลบ",
    deleteRoomPlaceholder: "รหัสห้อง 6 หลัก",
    deleteRoomMismatch: "รหัสห้องไม่ตรงกัน",
    deleteRoomFailed: "ลบห้องสอบไม่สำเร็จ",
    deletingRoom: "กำลังลบ…",
    clearQueueLabel: "ล้างคิว",
    clearSessionAria: "ล้างคิว",
    confirmClear: "ยืนยันล้างคิว",
    forceClear: "บังคับล้าง",
    sessionClearedStatus: "ล้างคิวแล้ว",
    endRoomBtn: "ปิดห้อง",
    confirmEndRoom: "ลบห้องสอบ",
    outPrefix: "อยู่ในห้องน้ำ:",
    roomToolsTitle: "ห้องสอบ",
    autoExpireNote: "ลบอัตโนมัติหลังไม่ใช้งาน 72 ชม.",

    authorName: "ปิยกวิน สดสุ่น",
    authorRole: "ผู้พัฒนา",
    copyrightNotice: "© 2026 ปิยกวิน สดสุ่น",
    guideLabel: "คู่มือ",
    guideAria: "คู่มือ — คู่มือการใช้งาน",
    backToApp: "หน้าหลัก",
    backToSession: "กลับเข้าห้อง",
    jumpToSectionLabel: "หัวข้อ",
    enlargeScreenshotAria: "ขยายภาพตัวอย่าง",
    closeLightboxAria: "ปิดภาพขยาย",
    zoomHint: "ขยาย",

    sessionNotFoundTitle: "ไม่พบห้องสอบ",
    sessionNotFoundBody: "ห้องสอบถูกปิดแล้วหรือรหัสไม่ถูกต้อง",
    storageWarningController: "การรีเฟรชอาจทำให้สิทธิ์ผู้คุมหลักหลุด",
    storageWarningStaff: "การรีเฟรชจะเข้าห้องใหม่อัตโนมัติด้วยชื่อของคุณ",
    backHome: "รายการห้อง",
  },
};
