; Passagem do nome antigo (Achievement Gambit) para Ourox na atualização: a pasta de instalação muda de nome.
; O instalador encontra a versão antiga pelo nsis.guid do electron-builder.yml, que não muda, e tira-a.
; Isto corre com os ficheiros novos já na pasta e antes de o instalador escrever o registo e os atalhos. É o único
; sítio por onde passam todas as instalações: em silêncio, com janela e para todos os utilizadores.
!ifndef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include FileFunc.nsh

  Var ouroxParent
  Var ouroxName
  Var ouroxTries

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
