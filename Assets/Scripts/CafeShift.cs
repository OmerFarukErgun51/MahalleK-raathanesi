using System;
using UnityEngine;

namespace Mahalle
{
    public enum Dish { None, Tea, Coffee, Toast, Dessert, Dirty }
    public enum Phase { Empty, Waiting, Ordered, Eating, Bill, Dirty, Cleaning }
    public enum Station { Tea, Coffee, Kitchen, Dessert, Till, Sink }

    [Serializable]
    public sealed class Worker
    {
        public bool active;
        public float x, z, angle, timer;
        public Dish hand, preparing;
        public int washingTable = -1;
        public int billTable = -1;
        public Vector3 Position => new Vector3(x, 0, z);
    }

    [Serializable]
    public sealed class Table
    {
        public Phase phase;
        public Dish order;
        public float timer;
        public int guest;
    }

    [Serializable]
    public sealed class CafeShift
    {
        public static readonly Vector3[] Tables = {
            new(-5, 0, 3.8f), new(-2.4f, 0, 3.8f), new(2.4f, 0, 3.8f), new(5, 0, 3.8f),
            new(-5, 0, 0.55f), new(-2.4f, 0, 0.55f), new(2.4f, 0, 0.55f), new(5, 0, 0.55f),
            new(-5, 0, -5.5f), new(-2.4f, 0, -5.5f), new(2.4f, 0, -5.5f), new(5, 0, -5.5f)
        };
        public static readonly Vector3[] Stations = {
            new(-2.9f, 0, 6.35f), new(-0.55f, 0, 6.35f), new(-5.15f, 0, 6.35f),
            new(1.75f, 0, 6.35f), new(5.6f, 0, -1.75f), new(4.65f, 0, 6.35f)
        };

        public Worker[] workers = new Worker[4];
        public Table[] tables = new Table[Tables.Length];
        public int cash, served;
        public float remaining = 240;
        public bool Finished => remaining <= 0;
        private float arrival = 7;
        private int guestSequence = 2;

        public CafeShift()
        {
            for (int i = 0; i < workers.Length; i++) workers[i] = new Worker();
            for (int i = 0; i < tables.Length; i++) tables[i] = new Table();
            tables[1] = new Table { phase = Phase.Waiting, order = Dish.Tea, guest = 0 };
            tables[6] = new Table { phase = Phase.Waiting, order = Dish.Toast, guest = 1 };
        }

        public void Join(int player)
        {
            workers[player] = new Worker { active = true, x = (player - 1.5f) * 0.55f, z = -1f };
        }

        public void Leave(int player)
        {
            int table = workers[player].washingTable;
            if (table >= 0) tables[table].phase = Phase.Dirty;
            table = workers[player].billTable;
            if (table >= 0) tables[table].phase = Phase.Bill;
            workers[player].active = false;
        }

        public void Advance(float delta)
        {
            if (Finished) return;
            remaining = Mathf.Max(0, remaining - delta);
            foreach (Worker worker in workers)
            {
                if (!worker.active || worker.timer <= 0) continue;
                worker.timer = Mathf.Max(0, worker.timer - delta);
                if (worker.timer > 0) continue;
                worker.hand = worker.preparing;
                worker.preparing = Dish.None;
                if (worker.washingTable < 0) continue;
                tables[worker.washingTable].phase = Phase.Empty;
                worker.washingTable = -1;
            }
            foreach (Table table in tables)
            {
                if (table.phase != Phase.Eating) continue;
                table.timer -= delta;
                if (table.timer <= 0) table.phase = Phase.Bill;
            }
            arrival -= delta;
            if (arrival > 0) return;
            arrival = 13;
            int start = (guestSequence * 5) % tables.Length;
            for (int offset = 0; offset < tables.Length; offset++)
            {
                Table table = tables[(start + offset) % tables.Length];
                if (table.phase != Phase.Empty) continue;
                table.phase = Phase.Waiting;
                table.order = (Dish)(1 + guestSequence % 4);
                table.guest = guestSequence++ % 8;
                break;
            }
        }

        public void Move(int player, Vector2 input, float delta)
        {
            Worker worker = workers[player];
            if (Finished || !worker.active) return;
            input = Vector2.ClampMagnitude(input, 1);
            if (input.sqrMagnitude < 0.001f) return;
            worker.angle = Mathf.Atan2(input.x, input.y) * Mathf.Rad2Deg;
            Vector3 step = new Vector3(input.x, 0, input.y) * (4.1f * delta);
            Vector3 next = worker.Position;
            next.x += step.x;
            if (Walkable(next)) worker.x = next.x;
            next.x = worker.x;
            next.z += step.z;
            if (Walkable(next)) worker.z = next.z;
        }

        private static bool Walkable(Vector3 point)
        {
            if (Mathf.Abs(point.x) > 6.55f || point.z < -7.05f || point.z > 6.55f) return false;
            if (Mathf.Abs(point.z + 3.1f) < 0.35f && Mathf.Abs(point.x) > 1.35f) return false;
            foreach (Vector3 table in Tables)
                if (Mathf.Abs(point.x - table.x) < 0.79f && Mathf.Abs(point.z - table.z) < 0.96f) return false;
            return !(point.x > 5.15f && Mathf.Abs(point.z + 1.75f) < 0.52f);
        }

        public string Prompt(int player, out int target)
        {
            Worker worker = workers[player];
            target = -1;
            if (Finished || !worker.active) return "";
            if (worker.timer > 0)
                return (worker.washingTable >= 0 ? "Yıkanıyor" : "Hazırlanıyor") +
                       $" · {Mathf.CeilToInt(worker.timer)} sn";
            string prompt = "";
            float best = 1.87f * 1.87f;
            for (int i = 0; i < tables.Length; i++)
            {
                string action = TableAction(worker, tables[i]);
                float distance = (worker.Position - Tables[i]).sqrMagnitude;
                if (action == "" || distance >= best) continue;
                target = i;
                best = distance;
                prompt = $"Masa {i + 1} · {action}";
            }
            for (int i = 0; i < Stations.Length; i++)
            {
                string action = StationAction(worker, (Station)i);
                float distance = (worker.Position - Stations[i]).sqrMagnitude;
                if (action == "" || distance >= best) continue;
                target = tables.Length + i;
                best = distance;
                prompt = action;
            }
            return prompt;
        }

        public void Interact(int player)
        {
            Prompt(player, out int target);
            if (target < 0) return;
            Worker worker = workers[player];
            if (target >= tables.Length)
            {
                Station station = (Station)(target - tables.Length);
                if (station == Station.Till)
                {
                    Table bill = tables[worker.billTable];
                    cash += Price(bill.order);
                    bill.phase = Phase.Dirty;
                    worker.billTable = -1;
                    return;
                }
                if (station == Station.Sink)
                {
                    worker.hand = Dish.None;
                    worker.timer = 1.8f;
                    return;
                }
                worker.preparing = StationDish(station);
                worker.timer = worker.preparing == Dish.Toast ? 3.5f : 1.5f;
                return;
            }
            Table table = tables[target];
            switch (table.phase)
            {
                case Phase.Waiting:
                    table.phase = Phase.Ordered;
                    break;
                case Phase.Ordered:
                    table.phase = Phase.Eating;
                    table.timer = 5;
                    worker.hand = Dish.None;
                    served++;
                    break;
                case Phase.Bill:
                    worker.billTable = target;
                    table.phase = Phase.Cleaning;
                    break;
                case Phase.Dirty:
                    worker.hand = Dish.Dirty;
                    worker.washingTable = target;
                    table.phase = Phase.Cleaning;
                    break;
            }
        }

        private static string TableAction(Worker worker, Table table) => table.phase switch
        {
            Phase.Waiting => $"Sipariş al ({Name(table.order)})",
            Phase.Ordered when worker.hand == table.order => $"{Name(table.order)} servis et",
            Phase.Bill when worker.hand == Dish.None && worker.billTable == -1 => "Hesabı al",
            Phase.Dirty when worker.hand == Dish.None && worker.billTable == -1 => "Tabakları topla",
            _ => ""
        };

        private string StationAction(Worker worker, Station station)
        {
            if (worker.billTable >= 0) return station == Station.Till ? "Kasada ödemeyi al" : "";
            if (worker.hand == Dish.Dirty) return station == Station.Sink ? "Tabakları yıka" : "";
            if (worker.hand != Dish.None || station == Station.Till || station == Station.Sink) return "";
            Dish dish = StationDish(station);
            int demand = 0;
            foreach (Table table in tables)
                if (table.phase == Phase.Ordered && table.order == dish) demand++;
            foreach (Worker other in workers)
                if (other.active && (other.hand == dish || other.preparing == dish)) demand--;
            return demand > 0 ? $"{Name(dish)} hazırla" : "";
        }

        private static Dish StationDish(Station station) => station switch
        {
            Station.Tea => Dish.Tea, Station.Coffee => Dish.Coffee,
            Station.Kitchen => Dish.Toast, Station.Dessert => Dish.Dessert, _ => Dish.None
        };

        public string Carrying(int player)
        {
            Worker worker = workers[player];
            if (worker.billTable >= 0) return "Hesap fişi";
            return Name(worker.hand);
        }

        private static int Price(Dish dish) => dish switch
        {
            Dish.Tea => 15, Dish.Coffee => 35, Dish.Toast => 55, Dish.Dessert => 40, _ => 0
        };

        public static string Name(Dish dish) => dish switch
        {
            Dish.Tea => "Çay", Dish.Coffee => "Kahve", Dish.Toast => "Tost",
            Dish.Dessert => "Tatlı", Dish.Dirty => "Kirli tabak", _ => ""
        };
    }
}
