; Passagem do nome antigo (Achievement Gambit) para Ourox na atualização: a pasta de instalação muda de nome.
; O instalador antigo é encontrado pelo nsis.guid do electron-builder.yml, que não muda.
!ifndef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include FileFunc.nsh

  ; pasta onde está a versão com o nome antigo (vazia se não houver mudança)
  Var ouroxOldDir

  Function ouroxNewDir
    Push $R0
    Push $R1
    ${GetFileName} $INSTDIR $R0
    ${GetParent} $INSTDIR $R1
    ${If} $R0 == "Achievement Gambit"
    ; se já houver uma pasta Ourox ao lado, não se mexe no que lá está
    ${AndIfNot} ${FileExists} "$R1\Ourox\*.*"
      StrCpy $ouroxOldDir $INSTDIR
      StrCpy $INSTDIR "$R1\Ourox"
    ${EndIf}
    Pop $R1
    Pop $R0
  FunctionEnd

  ; atualização em silêncio: não passa por nenhuma página
  !macro customInit
    ${If} ${Silent}
      Call ouroxNewDir
    ${EndIf}
  !macroend

  ; instalação com janela: a página "para quem instalar" volta a pôr a pasta antiga, por isso muda-se depois dela
  !macro customPageAfterChangeDir
    Page custom ouroxDirPage
    Function ouroxDirPage
      Call ouroxNewDir
      Abort
    FunctionEnd
  !macroend

  !include getProcessInfo.nsh
  Var pid

  ; a app que pode estar aberta ainda é a da pasta antiga
  !macro customCheckAppRunning
    !insertmacro IS_POWERSHELL_AVAILABLE
    ${If} $ouroxOldDir != ""
      StrCpy $R9 $INSTDIR
      StrCpy $INSTDIR $ouroxOldDir
      ${If} $IsPowerShellAvailable != 0
        nsExec::Exec `"$SYSDIR\taskkill.exe" /F /IM "Achievement Gambit.exe"`
        Pop $R8
      ${EndIf}
    ${EndIf}
    !insertmacro _CHECK_APP_RUNNING
    ${If} $ouroxOldDir != ""
      StrCpy $INSTDIR $R9
    ${EndIf}
  !macroend

  ; a pasta antiga só sai se estiver vazia
  !macro customInstall
    ${If} $ouroxOldDir != ""
      SetOutPath $INSTDIR
      RMDir $ouroxOldDir
    ${EndIf}
  !macroend
!endif
