using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]

namespace Mahalle
{
    internal sealed class CafeLan : IDisposable
    {
        public const int Port = 47521;
        private readonly ConcurrentQueue<Link> incoming = new();
        private TcpListener listener;
        private TcpClient connecting;
        private readonly object gate = new();
        private bool closed;
        private string error;

        public string Error { get { lock (gate) return error; } }

        public static string Address()
        {
            foreach (var adapter in System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces())
            {
                if (adapter.OperationalStatus != System.Net.NetworkInformation.OperationalStatus.Up ||
                    adapter.NetworkInterfaceType == System.Net.NetworkInformation.NetworkInterfaceType.Loopback)
                    continue;
                foreach (var address in adapter.GetIPProperties().UnicastAddresses)
                {
                    if (address.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                    byte[] bytes = address.Address.GetAddressBytes();
                    if (bytes[0] == 10 || (bytes[0] == 192 && bytes[1] == 168) ||
                        (bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31))
                        return address.Address.ToString();
                }
            }
            return "127.0.0.1";
        }

        public void Host()
        {
            var server = new TcpListener(IPAddress.Any, Port);
            server.Start(4);
            listener = server;
            _ = Listen(server);
        }

        private async System.Threading.Tasks.Task Listen(TcpListener server)
        {
            try
            {
                while (true) Accept(await server.AcceptTcpClientAsync().ConfigureAwait(false));
            }
            catch (SocketException ex) { SetError(ex.Message); }
            catch (ObjectDisposedException) { }
        }

        public void Join(IPAddress address)
        {
            var client = new TcpClient(AddressFamily.InterNetwork);
            connecting = client;
            _ = Connect(client, address);
        }

        private async System.Threading.Tasks.Task Connect(TcpClient client, IPAddress address)
        {
            try
            {
                var connect = client.ConnectAsync(address, Port);
                if (await System.Threading.Tasks.Task.WhenAny(connect, System.Threading.Tasks.Task.Delay(6000))
                    .ConfigureAwait(false) != connect)
                {
                    SetError("Sunucuya ulaşılamadı.");
                    client.Close();
                    return;
                }
                await connect.ConfigureAwait(false);
                Accept(client);
            }
            catch (SocketException) { SetError("Sunucuya ulaşılamadı."); }
            catch (ObjectDisposedException) { }
        }

        private void Accept(TcpClient client)
        {
            lock (gate)
            {
                if (closed || incoming.Count >= 4) client.Close();
                else incoming.Enqueue(new Link(client));
            }
        }

        private void SetError(string message)
        {
            lock (gate)
                if (!closed) error = message;
        }

        public bool TryTake(out Link link) => incoming.TryDequeue(out link);

        public void Dispose()
        {
            lock (gate)
            {
                closed = true;
                listener?.Stop();
                connecting?.Close();
                while (incoming.TryDequeue(out Link link)) link.Dispose();
            }
        }

        internal sealed class Link : IDisposable
        {
            private const int MaxPacket = 8192;
            private readonly TcpClient client;
            private readonly NetworkStream stream;
            private readonly ConcurrentQueue<string> received = new();
            private int closed;
            public bool Closed => Volatile.Read(ref closed) != 0;

            public Link(TcpClient client)
            {
                this.client = client;
                client.NoDelay = true;
                client.SendTimeout = 30;
                stream = client.GetStream();
                _ = Read();
            }

            public bool TryRead(out string packet) => received.TryDequeue(out packet);

            private async System.Threading.Tasks.Task Read()
            {
                var buffer = new byte[2048];
                var packet = new byte[MaxPacket];
                int length = 0;
                try
                {
                    while (!Closed)
                    {
                        int count = await stream.ReadAsync(buffer, 0, buffer.Length).ConfigureAwait(false);
                        if (count == 0) break;
                        for (int i = 0; i < count; i++)
                        {
                            if (buffer[i] == (byte)'\n')
                            {
                                if (length == 0 || received.Count >= 32) return;
                                received.Enqueue(Encoding.UTF8.GetString(packet, 0, length));
                                length = 0;
                            }
                            else
                            {
                                if (length >= packet.Length) return;
                                packet[length++] = buffer[i];
                            }
                        }
                    }
                }
                catch (IOException) { }
                catch (ObjectDisposedException) { }
                finally { Dispose(); }
            }

            public void Send(string packet)
            {
                if (Closed) return;
                byte[] bytes = Encoding.UTF8.GetBytes(packet + "\n");
                try { stream.Write(bytes, 0, bytes.Length); }
                catch (IOException) { Dispose(); }
                catch (ObjectDisposedException) { Dispose(); }
            }

            public void Dispose()
            {
                if (Interlocked.Exchange(ref closed, 1) == 0) client.Close();
            }
        }
    }
}
