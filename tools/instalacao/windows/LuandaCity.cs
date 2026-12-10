using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class LuandaCity
{
    private const string Endereco = "https://luandacity.online/";

    [STAThread]
    private static int Main(string[] args)
    {
        string edge = EncontrarEdge();
        if (args.Length == 1 && args[0] == "--verificar")
            return edge == null ? 2 : 0;

        try
        {
            if (edge != null)
            {
                var janela = new ProcessStartInfo(edge, "--app=" + Endereco)
                {
                    UseShellExecute = false
                };
                Process.Start(janela);
            }
            else
            {
                Process.Start(new ProcessStartInfo(Endereco) { UseShellExecute = true });
            }
            return 0;
        }
        catch (Exception erro)
        {
            MessageBox.Show("Abre " + Endereco + " no teu navegador.\n\n" + erro.Message,
                "Luanda City", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 1;
        }
    }

    private static string EncontrarEdge()
    {
        string[] pastas =
        {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        };
        foreach (string pasta in pastas)
        {
            if (string.IsNullOrEmpty(pasta))
                continue;
            string candidato = Path.Combine(pasta, "Microsoft", "Edge", "Application", "msedge.exe");
            if (File.Exists(candidato))
                return candidato;
        }
        return null;
    }
}
