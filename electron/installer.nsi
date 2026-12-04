Unicode true
!include "MUI2.nsh"

!ifndef APP_VERSION
  !define APP_VERSION "2.2.1"
!endif
!ifndef SOURCE_DIR
  !define SOURCE_DIR "..\release\Quynh Tea-win32-x64"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "..\release\Quynh-Tea-Setup-${APP_VERSION}-win-x64.exe"
!endif
!ifndef ICON_FILE
  !define ICON_FILE "..\dist-electron-app\icon.ico"
!endif

Name "Quynh Tea"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\Quynh Tea"
InstallDirRegKey HKCU "Software\QuynhTea" "Install_Dir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ICON "${ICON_FILE}"
!define MUI_UNICON "${ICON_FILE}"
!define MUI_ABORTWARNING

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Quynh Tea.exe"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "Quynh Tea" SecMain
  SetOutPath "$INSTDIR"
  File /r "${SOURCE_DIR}\*.*"

  WriteRegStr HKCU "Software\QuynhTea" "Install_Dir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuynhTea" "DisplayName" "Quynh Tea"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuynhTea" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuynhTea" "Publisher" "Quỳnh Tea"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuynhTea" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\Quynh Tea"
  CreateShortcut "$SMPROGRAMS\Quynh Tea\Quynh Tea.lnk" "$INSTDIR\Quynh Tea.exe"
  CreateShortcut "$SMPROGRAMS\Quynh Tea\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\Quynh Tea.lnk" "$INSTDIR\Quynh Tea.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Quynh Tea.lnk"
  RMDir /r "$SMPROGRAMS\Quynh Tea"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuynhTea"
  DeleteRegKey HKCU "Software\QuynhTea"
SectionEnd
