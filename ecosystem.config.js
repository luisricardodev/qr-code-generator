module.exports = {
    apps: [
      {
        name: "qr-code",
        script: "npm",
        args: "run start",
        interpreter: "cmd.exe",
        cwd: "C:/Users/projeto01/Documents/Node Projetos/qr-code-generator", // <-- caminho completo
        windowsHide: false,
      },
    ],
  };
  