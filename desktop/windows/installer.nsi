; The Windows installer of Knowhold (npm run installers builds it with NSIS: makensis).
;
; It installs for the current user only, so no administrator password is needed: the program goes to
; %LOCALAPPDATA%\Programs\Knowhold, with a Start menu entry, a desktop icon (a box on the last page), and an entry
; in Settings > Apps to uninstall it. It speaks English, Spanish or French, following Windows.
; The saved games, the Hall of Fame and the options are kept by the browser, so uninstalling does not remove them.
;
; The command line gives: VERSION (0.1.0), VERSION4 (0.1.0.0), EXE (Knowhold.exe), ICON (.ico), SIDE and HEADER
; (the installer's pictures, .bmp), LICENSE (the MIT license) and OUTFILE (the installer to write).

; 64-bit, like Knowhold itself (Windows 10 and 11; ARM computers run it too).
Target amd64-unicode
ManifestDPIAware true
SetCompressor /SOLID lzma
RequestExecutionLevel user

!include "MUI2.nsh"
!include "FileFunc.nsh"

!define APP "Knowhold"
!define PUBLISHER "Alejandro Castaneda"
!define WEBSITE "https://github.com/kehsiaocuba-ux/knowhold"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Knowhold"
!define UNINSTALLER "Uninstall Knowhold.exe"

Name "${APP}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Knowhold"
InstallDirRegKey HKCU "Software\Knowhold" "InstallDir"
BrandingText "Knowhold ${VERSION}"

VIProductVersion "${VERSION4}"
VIAddVersionKey /LANG=1033 "ProductName" "Knowhold"
VIAddVersionKey /LANG=1033 "FileDescription" "Knowhold Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "${PUBLISHER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Copyright (c) 2026 ${PUBLISHER}. MIT License."
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"

; ---------- the pages ----------

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${SIDE}"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${SIDE}"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${HEADER}"
!define MUI_HEADERIMAGE_UNBITMAP "${HEADER}"
!define MUI_ABORTWARNING

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "${LICENSE}"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
; The last page: start Knowhold now, and put its icon on the desktop (both ticked).
!define MUI_FINISHPAGE_RUN "$INSTDIR\Knowhold.exe"
!define MUI_FINISHPAGE_RUN_TEXT "$(StartNow)"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "$(DesktopIcon)"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION DesktopShortcut
!define MUI_FINISHPAGE_LINK "$(Website)"
!define MUI_FINISHPAGE_LINK_LOCATION "${WEBSITE}"
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "French"

LangString StartNow ${LANG_ENGLISH} "Start Knowhold now"
LangString StartNow ${LANG_SPANISH} "Abrir Knowhold ahora"
LangString StartNow ${LANG_FRENCH} "Lancer Knowhold maintenant"
LangString DesktopIcon ${LANG_ENGLISH} "Put a Knowhold icon on the desktop"
LangString DesktopIcon ${LANG_SPANISH} "Poner un ícono de Knowhold en el escritorio"
LangString DesktopIcon ${LANG_FRENCH} "Mettre une icône Knowhold sur le bureau"
LangString Website ${LANG_ENGLISH} "Knowhold on the web"
LangString Website ${LANG_SPANISH} "Knowhold en la web"
LangString Website ${LANG_FRENCH} "Knowhold sur le web"
LangString Description ${LANG_ENGLISH} "Knowhold: the Grand Prix of Knowledge, a trivia board game"
LangString Description ${LANG_SPANISH} "Knowhold: el Gran Premio del Conocimiento, un juego de mesa de preguntas"
LangString Description ${LANG_FRENCH} "Knowhold : le Grand Prix du Savoir, un jeu de plateau de questions"

; ---------- installing ----------

Section "Knowhold" SecMain
  SectionIn RO
  ; A Knowhold that is running is closed first, so its file can be replaced.
  nsExec::Exec 'taskkill /F /IM Knowhold.exe'
  Pop $0
  SetOutPath "$INSTDIR"
  File "/oname=Knowhold.exe" "${EXE}"
  File "/oname=LICENSE.txt" "${LICENSE}"
  WriteUninstaller "$INSTDIR\${UNINSTALLER}"
  CreateShortCut "$SMPROGRAMS\Knowhold.lnk" "$INSTDIR\Knowhold.exe" "" "$INSTDIR\Knowhold.exe" 0 SW_SHOWNORMAL "" "$(Description)"

  WriteRegStr HKCU "Software\Knowhold" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "Knowhold"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\Knowhold.exe,0"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "URLInfoAbout" "${WEBSITE}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "HelpLink" "${WEBSITE}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\${UNINSTALLER}"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\${UNINSTALLER}" /S'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "EstimatedSize" "$0"
SectionEnd

Function DesktopShortcut
  CreateShortCut "$DESKTOP\Knowhold.lnk" "$INSTDIR\Knowhold.exe" "" "$INSTDIR\Knowhold.exe" 0 SW_SHOWNORMAL "" "$(Description)"
FunctionEnd

; ---------- uninstalling ----------

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM Knowhold.exe'
  Pop $0
  Delete "$INSTDIR\Knowhold.exe"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\${UNINSTALLER}"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Knowhold.lnk"
  Delete "$DESKTOP\Knowhold.lnk"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  DeleteRegKey HKCU "Software\Knowhold"
SectionEnd
