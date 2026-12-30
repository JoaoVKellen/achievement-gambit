; Passagem do nome antigo (Achievement Gambit) para Ourox na atualização: a pasta de instalação muda de nome.
; O instalador encontra a versão antiga pelo nsis.guid do electron-builder.yml, que não muda, e tira-a.
!ifndef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include FileFunc.nsh

  Var ouroxParent
  Var ouroxName
  Var ouroxTries

  ; instalação com janela: o electron-builder juntava "\Ourox" à pasta antiga, por não ter o nome da app
  !macro customPageAfterChangeDir
    Page custom ouroxDirPage
    Function ouroxDirPage
      ${GetFileName} $INSTDIR $ouroxName
      ${GetParent} $INSTDIR $ouroxParent
      ${If} $ouroxName == "Achievement Gambit"
      ${AndIfNot} ${FileExists} "$ouroxParent\Ourox\*.*"
        StrCpy $INSTDIR "$ouroxParent\Ourox"
      ${EndIf}
      ; não há nada para mostrar: segue para a instalação
      Abort
    FunctionEnd
  !macroend

  ; atualização em silêncio: corre com os ficheiros novos já na pasta e antes de se escreverem o registo e os atalhos,
  ; o único sítio por onde passam todas (também as que pedem permissão de administrador, que voltam a ler a pasta antiga)
  !macro customFiles_x64
    ${GetFileName} $INSTDIR $ouroxName
    ${GetParent} $INSTDIR $ouroxParent
    ${If} $ouroxName == "Achievement Gambit"
    ; se já houver uma pasta Ourox ao lado, não se mexe no que lá está
    ${AndIfNot} ${FileExists} "$ouroxParent\Ourox\*.*"
      ; o instalador não pode estar dentro da pasta que muda de nome
      SetOutPath $TEMP
      StrCpy $ouroxTries 0
      ${Do}
        ClearErrors
        Rename $INSTDIR "$ouroxParent\Ourox"
        ${IfNot} ${Errors}
          StrCpy $INSTDIR "$ouroxParent\Ourox"
          StrCpy $appExe "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
          ${Break}
        ${EndIf}
        ; um antivírus pode estar a ver os ficheiros novos; se não passar, a app fica na pasta de sempre
        IntOp $ouroxTries $ouroxTries + 1
        Sleep 1000
      ${LoopUntil} $ouroxTries >= 10
      ClearErrors
      SetOutPath $INSTDIR
    ${EndIf}
  !macroend
!endif

; Desinstalar tira também o que o Ourox pôs no Windows (Definições › Windows). Uma atualização corre com --updated e não mexe em nada.
; Está tudo na conta de quem usa o PC, mesmo quando a app foi instalada para todos.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    RMDir /r "$SMPROGRAMS\Ourox"
    DeleteRegKey HKCU "Software\Classes\ourox"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Ourox"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "electron.app.Ourox"
    ${if} $installMode == "all"
      SetShellVarContext all
    ${endif}
  ${endif}
!macroend
