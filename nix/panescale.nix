{
  lib,
  stdenvNoCC,
  bun,
  cacert,
  makeBinaryWrapper,
  writableTmpDirAsHomeHook,
  zstd,
}:
let
  root = ../.;

  manifests = lib.fileset.unions (
    [
      ../package.json
      ../bun.lock
      ../patches
    ]
    ++ map (lib.fileset.fileFilter (file: file.name == "package.json")) [
      ../apps
      ../packages
    ]
  );

  source = lib.fileset.toSource {
    inherit root;
    fileset = lib.fileset.unions [
      manifests
      ../tsconfig.base.json
      ../apps/panescale/src
      ../apps/panescale/tsconfig.json
      ../apps/panescale/vite.config.ts
      (lib.fileset.maybeMissing ../apps/panescale/static)
      (lib.fileset.fileFilter (file: file.hasExt "ts") ../packages)
    ];
  };

  # Bun's cache rather than node_modules, because it is the same on every
  # platform. After bun.lock changes, run nix/update-bun-hash.sh.
  bunCache = stdenvNoCC.mkDerivation {
    pname = "panescale-bun-cache";
    version = "1";

    src = lib.fileset.toSource {
      inherit root;
      fileset = manifests;
    };

    nativeBuildInputs = [
      bun
      cacert
      writableTmpDirAsHomeHook
      zstd
    ];

    impureEnvVars = lib.fetchers.proxyImpureEnvVars;

    dontConfigure = true;
    dontFixup = true;

    buildPhase = ''
      runHook preBuild

      export BUN_INSTALL_CACHE_DIR=$(mktemp -d)/bun-cache
      bun pm fetch --os='*' --cpu='*' --libc='*'
      find "$BUN_INSTALL_CACHE_DIR" -mindepth 2 -maxdepth 3 -type l -delete
      find "$BUN_INSTALL_CACHE_DIR" -mindepth 1 -maxdepth 2 -type d -empty -delete

      runHook postBuild
    '';

    installPhase = ''
      runHook preInstall

      mkdir -p $out
      LC_ALL=C tar \
        --sort=name \
        --mtime="@$SOURCE_DATE_EPOCH" \
        --owner=0 --group=0 --numeric-owner \
        --mode=u=rwX,go=rX \
        --pax-option=exthdr.name=%d/PaxHeaders/%f,delete=atime,delete=ctime \
        --zstd -cf $out/bun-cache.tar.zst \
        -C "$BUN_INSTALL_CACHE_DIR" .

      runHook postInstall
    '';

    outputHashMode = "recursive";
    outputHash = "sha256-nAexa17/HDnQXiQ36XZPaZPKck2lWkBRcLuKn0PfVsI=";
  };
in
stdenvNoCC.mkDerivation {
  pname = "panescale";
  version = (lib.importJSON ../packages/core/package.json).version;

  src = source;

  nativeBuildInputs = [
    bun
    makeBinaryWrapper
    writableTmpDirAsHomeHook
    zstd
  ];

  configurePhase = ''
    runHook preConfigure

    export BUN_INSTALL_CACHE_DIR=$(mktemp -d)
    tar --zstd --no-same-owner -xf ${bunCache}/bun-cache.tar.zst -C "$BUN_INSTALL_CACHE_DIR"
    bun install --filter panescale --offline --frozen-lockfile --ignore-scripts

    runHook postConfigure
  '';

  buildPhase = ''
    runHook preBuild

    bun run --filter panescale build

    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall

    mkdir -p $out/share/panescale
    cp -r apps/panescale/build/. $out/share/panescale
    makeBinaryWrapper ${lib.getExe bun} $out/bin/panescale \
      --add-flags $out/share/panescale/index.js

    runHook postInstall
  '';

  passthru = { inherit bunCache; };

  meta = {
    description = "Admin dashboard for Headscale and Tailscale";
    license = lib.licenses.mit;
    mainProgram = "panescale";
    inherit (bun.meta) platforms;
  };
}
