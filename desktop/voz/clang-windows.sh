#!/usr/bin/env bash
# Windows (GitHub Actions): compilar whisper.cpp con clang-cl + Ninja dentro del entorno de Visual Studio.
# Con MSVC, ggml salió ~13 veces más lento (turbo: 660 s por frase contra 52 s con clang-cl, mismo runner, AVX2 en ambos).
# Deja el entorno de vcvars64 en $GITHUB_ENV para los pasos siguientes (incluido tauri build).
set -euo pipefail
VS=$("/c/Program Files (x86)/Microsoft Visual Studio/Installer/vswhere.exe" -latest -property installationPath)
printf '@echo off\r\ncall "%s\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\r\nset\r\n' "$VS" > "$RUNNER_TEMP/vsenv.bat"
cmd //c "$(cygpath -w "$RUNNER_TEMP/vsenv.bat")" | tr -d '\r' > "$RUNNER_TEMP/vsenv.txt"
LLVM=""
LINKER=""
while IFS='=' read -r k v; do
  case "${k^^}" in
    PATH|INCLUDE|LIB|LIBPATH|VCINSTALLDIR|VCTOOLSINSTALLDIR|VCTOOLSVERSION|VSINSTALLDIR|WINDOWSSDKDIR|WINDOWSSDKVERSION|WINDOWSSDKBINPATH|WINDOWSSDKLIBVERSION|UCRTVERSION|UNIVERSALCRTSDKDIR|EXTENSIONSDKDIR|DEVENVDIR|PLATFORM|VSCMD_ARG_TGT_ARCH|VSCMD_ARG_HOST_ARCH)
      [ "${k^^}" = VCINSTALLDIR ] && LLVM="${v}Tools\\Llvm\\x64\\bin"
      [ "${k^^}" = VCTOOLSINSTALLDIR ] && LINKER="${v}bin\\Hostx64\\x64\\link.exe"
      [ "${k^^}" = PATH ] && P="$v" && continue
      echo "$k=$v" >> "$GITHUB_ENV" ;;
  esac
done < "$RUNNER_TEMP/vsenv.txt"
# el clang de Visual Studio va primero (el LLVM suelto del runner puede ser más viejo que el STL de VS)
if [ -n "$LLVM" ] && [ -f "$(cygpath -u "$LLVM")/clang-cl.exe" ]; then P="$LLVM;$P"; fi
echo "PATH=$P" >> "$GITHUB_ENV"
{
  echo "CMAKE_GENERATOR=Ninja"
  echo "CC=clang-cl"
  echo "CXX=clang-cl"
  echo "CXXFLAGS=-EHsc -GR"  # con guion: Git bash convierte "/EHsc" en una ruta
} >> "$GITHUB_ENV"
# en los pasos bash, /usr/bin de Git va antes en PATH y su link.exe (coreutils) no es el enlazador: fijar el de MSVC
if [ -n "$LINKER" ] && [ -f "$(cygpath -u "$LINKER")" ]; then
  echo "CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER=$LINKER" >> "$GITHUB_ENV"
fi
echo "clang-cl de: $LLVM"
echo "enlazador: $LINKER"
