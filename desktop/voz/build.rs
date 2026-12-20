// En macOS, el código Metal de ggml usa @available(...), que necesita ___isPlatformVersionAtLeast
// de compiler-rt (libclang_rt.osx.a). Rust enlaza con -nodefaultlibs y no la incluye: se agrega aquí.
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("macos") {
        return;
    }
    let dir = Command::new("clang")
        .arg("--print-resource-dir")
        .output()
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim().to_string());
    if let Some(d) = dir.filter(|d| !d.is_empty()) {
        println!("cargo:rustc-link-search=native={}/lib/darwin", d);
        println!("cargo:rustc-link-lib=static=clang_rt.osx");
    }
}
