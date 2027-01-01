; Instalator „Notepad by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Notepad by Paker"
!define EXE "Notepad by Paker.exe"
!ifndef VERSION
  !define VERSION "0.3.17"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerNotepad"

!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "Notepad-Windows7.exe"
InstallDir "$PROGRAMFILES32\Notepad by Paker"
!else
OutFile "Notepad-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Notepad by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "wznowienie.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\Notepad"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 200
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Notatnik by Paker"
LangString T_WELCOME ${LANG_POLISH} "Notatnik by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Szybki edytor tekstu z kartami, numerami wierszy, szukaniem i zamianą (także wyrażenia regularne) oraz rozpoznawaniem kodowania. Działa też na Androidzie i w przeglądarce.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera."
LangString T_FINISH_TEXT ${LANG_POLISH} "Notatnik by Paker jest zainstalowany.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera."
LangString T_RUN ${LANG_POLISH} "Uruchom Notatnik by Paker"
LangString M_SHORTCUT ${LANG_POLISH} "zapisze każdą myśl"
LangString APPTITLE ${LANG_ENGLISH} "Notepad by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Notepad by Paker"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "Fast text editor with tabs, line numbers, find and replace (regular expressions too) and encoding detection. Also on Android and in the browser.$\r$\n$\r$\nThe program sends nothing from your computer."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Notepad by Paker is installed.$\r$\n$\r$\nThe program sends nothing from your computer."
LangString T_RUN ${LANG_ENGLISH} "Run Notepad by Paker"
LangString M_SHORTCUT ${LANG_ENGLISH} "writes down every thought"
LangString APPTITLE ${LANG_GERMAN} "Editor by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Editor by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Schneller Texteditor mit Tabs, Zeilennummern, Suchen und Ersetzen (auch mit regulären Ausdrücken) und Erkennung der Zeichenkodierung. Auch für Android und im Browser.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer."
LangString T_FINISH_TEXT ${LANG_GERMAN} "Editor by Paker wurde installiert.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer."
LangString T_RUN ${LANG_GERMAN} "Editor by Paker starten"
LangString M_SHORTCUT ${LANG_GERMAN} "hält jeden Gedanken fest"
LangString APPTITLE ${LANG_FRENCH} "Bloc-notes by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Bloc-notes by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Éditeur de texte rapide avec onglets, numéros de ligne, recherche et remplacement (expressions régulières aussi) et détection de l’encodage. Aussi sur Android et dans le navigateur.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur."
LangString T_FINISH_TEXT ${LANG_FRENCH} "Bloc-notes by Paker est installé.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur."
LangString T_RUN ${LANG_FRENCH} "Lancer Bloc-notes by Paker"
LangString M_SHORTCUT ${LANG_FRENCH} "note chaque idée"
LangString APPTITLE ${LANG_SPANISH} "Bloc de notas by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Bloc de notas by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Editor de texto rápido con pestañas, números de línea, buscar y reemplazar (también expresiones regulares) y detección de codificación. También en Android y en el navegador.$\r$\n$\r$\nEl programa no envía nada desde tu equipo."
LangString T_FINISH_TEXT ${LANG_SPANISH} "Bloc de notas by Paker está instalado.$\r$\n$\r$\nEl programa no envía nada desde tu equipo."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Bloc de notas by Paker"
LangString M_SHORTCUT ${LANG_SPANISH} "anota cada idea"
LangString APPTITLE ${LANG_ITALIAN} "Blocco note by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Blocco note by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Editor di testo veloce con schede, numeri di riga, trova e sostituisci (anche espressioni regolari) e rilevamento della codifica. Anche su Android e nel browser.$\r$\n$\r$\nIl programma non invia nulla dal computer."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Blocco note by Paker è installato.$\r$\n$\r$\nIl programma non invia nulla dal computer."
LangString T_RUN ${LANG_ITALIAN} "Avvia Blocco note by Paker"
LangString M_SHORTCUT ${LANG_ITALIAN} "annota ogni idea"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Bloco de notas by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Bloco de notas by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Editor de texto rápido com abas, números de linha, localizar e substituir (também expressões regulares) e detecção de codificação. Também no Android e no navegador.$\r$\n$\r$\nO programa não envia nada do seu computador."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Bloco de notas by Paker foi instalado.$\r$\n$\r$\nO programa não envia nada do seu computador."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Bloco de notas by Paker"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "anota cada ideia"
LangString APPTITLE ${LANG_DUTCH} "Kladblok by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Kladblok by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Snelle teksteditor met tabbladen, regelnummers, zoeken en vervangen (ook reguliere expressies) en detectie van de tekencodering. Ook op Android en in de browser.$\r$\n$\r$\nHet programma verzendt niets van uw computer."
LangString T_FINISH_TEXT ${LANG_DUTCH} "Kladblok by Paker is geïnstalleerd.$\r$\n$\r$\nHet programma verzendt niets van uw computer."
LangString T_RUN ${LANG_DUTCH} "Kladblok by Paker starten"
LangString M_SHORTCUT ${LANG_DUTCH} "schrijft elke gedachte op"
LangString APPTITLE ${LANG_CZECH} "Poznámkový blok by Paker"
LangString T_WELCOME ${LANG_CZECH} "Poznámkový blok by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Rychlý textový editor s kartami, čísly řádků, hledáním a nahrazováním (i regulární výrazy) a rozpoznáním kódování. Také pro Android a v prohlížeči.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá."
LangString T_FINISH_TEXT ${LANG_CZECH} "Poznámkový blok by Paker je nainstalován.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá."
LangString T_RUN ${LANG_CZECH} "Spustit Poznámkový blok by Paker"
LangString M_SHORTCUT ${LANG_CZECH} "zapíše každou myšlenku"
LangString APPTITLE ${LANG_SLOVAK} "Poznámkový blok by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Poznámkový blok by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Rýchly textový editor s kartami, číslami riadkov, hľadaním a nahrádzaním (aj regulárne výrazy) a rozpoznaním kódovania. Aj pre Android a v prehliadači.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Poznámkový blok by Paker je nainštalovaný.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Poznámkový blok by Paker"
LangString M_SHORTCUT ${LANG_SLOVAK} "zapíše každú myšlienku"
LangString APPTITLE ${LANG_UKRAINIAN} "Блокнот by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Блокнот by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Швидкий текстовий редактор із вкладками, номерами рядків, пошуком і заміною (також регулярні вирази) та визначенням кодування. Також на Android і в браузері.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Блокнот by Paker встановлено.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Блокнот by Paker"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "запише кожну думку"
LangString APPTITLE ${LANG_RUSSIAN} "Блокнот by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Блокнот by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Быстрый текстовый редактор с вкладками, номерами строк, поиском и заменой (в том числе регулярные выражения) и определением кодировки. Также на Android и в браузере.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Блокнот by Paker установлен.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Блокнот by Paker"
LangString M_SHORTCUT ${LANG_RUSSIAN} "запишет любую мысль"
LangString APPTITLE ${LANG_TURKISH} "Not Defteri by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Not Defteri by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Sekmeler, satır numaraları, bul ve değiştir (düzenli ifadeler dahil) ve kodlama algılama içeren hızlı metin düzenleyici. Android’de ve tarayıcıda da.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez."
LangString T_FINISH_TEXT ${LANG_TURKISH} "Not Defteri by Paker yüklendi.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez."
LangString T_RUN ${LANG_TURKISH} "Not Defteri by Paker uygulamasını çalıştır"
LangString M_SHORTCUT ${LANG_TURKISH} "her fikri not eder"
LangString APPTITLE ${LANG_SIMPCHINESE} "记事本 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "记事本 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "带标签页、行号、查找替换（含正则表达式）和编码识别的快速文本编辑器。也支持 Android 和浏览器。$\r$\n$\r$\n程序不会从你的电脑发送任何内容。"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "记事本 by Paker 已安装。$\r$\n$\r$\n程序不会从你的电脑发送任何内容。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 记事本 by Paker"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "记下每个想法"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."

LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Notepad by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Notepad by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Notepad by Paker"
    StrCpy $INSTDIR "$INSTDIR\Notepad by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall Notepad by Paker.exe"
  Delete "$DESKTOP\Notepad by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\Bloc de notas by Paker.lnk"
  Delete "$SMPROGRAMS\Bloc-notes by Paker.lnk"
  Delete "$SMPROGRAMS\Blocco note by Paker.lnk"
  Delete "$SMPROGRAMS\Bloco de notas by Paker.lnk"
  Delete "$SMPROGRAMS\Editor by Paker.lnk"
  Delete "$SMPROGRAMS\Kladblok by Paker.lnk"
  Delete "$SMPROGRAMS\Not Defteri by Paker.lnk"
  Delete "$SMPROGRAMS\Notatnik by Paker.lnk"
  Delete "$SMPROGRAMS\Notepad by Paker.lnk"
  Delete "$SMPROGRAMS\Poznámkový blok by Paker.lnk"
  Delete "$SMPROGRAMS\Блокнот by Paker.lnk"
  Delete "$SMPROGRAMS\记事本 by Paker.lnk"
  Delete "$SMPROGRAMS\Notepad by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\Notepad"
  ; start razem z systemem (karteczki i przypomnienia); notatki użytkownika zostają
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "NotepadByPaker"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "NotepadByPaker"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Bloc de notas by Paker.lnk"
  Delete "$SMPROGRAMS\Bloc-notes by Paker.lnk"
  Delete "$SMPROGRAMS\Blocco note by Paker.lnk"
  Delete "$SMPROGRAMS\Bloco de notas by Paker.lnk"
  Delete "$SMPROGRAMS\Editor by Paker.lnk"
  Delete "$SMPROGRAMS\Kladblok by Paker.lnk"
  Delete "$SMPROGRAMS\Not Defteri by Paker.lnk"
  Delete "$SMPROGRAMS\Notatnik by Paker.lnk"
  Delete "$SMPROGRAMS\Notepad by Paker.lnk"
  Delete "$SMPROGRAMS\Poznámkový blok by Paker.lnk"
  Delete "$SMPROGRAMS\Блокнот by Paker.lnk"
  Delete "$SMPROGRAMS\记事本 by Paker.lnk"
  Delete "$SMPROGRAMS\Notepad by Paker.lnk"
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
