using UnityEngine;

namespace Mahalle
{
    internal sealed class ShopService
    {
        internal const int TeaPrice = 10;
        internal int Revenue { get; private set; }
        internal int Recipe => (visit + 1) % TeaPour.Names.Length;
        internal bool HasOrder => stage == Stage.Ordered;
        internal bool Carrying => stage == Stage.Carrying;
        private int stars;
        private float teaRatio;

        internal void TakeTea(TeaPour drink)
        {
            if (!HasOrder || !drink.Scored || drink.Recipe != Recipe)
                return;
            stars = drink.Stars;
            teaRatio = drink.Ratio;
            tray = CafeModels.Create(owner.transform,CafeModels.Tray,Vector3.zero);
            tray.transform.rotation = Quaternion.LookRotation(Vector3.forward,Vector3.Cross(Vector3.forward,owner.transform.right));
            tray.transform.localScale = Vector3.one*.86f;
            glass = CafeModels.Create(tray.transform,CafeModels.Tea,new Vector3(0,-.02f,.017f));
            CafeModels.DrinkLevel(glass,teaRatio,1);
            HoldTray();
            stage = Stage.Carrying;
        }
        private enum Stage { Entering, Ordered, Carrying, Drinking, Leaving, BetweenVisits }
        private static readonly (string name, Color tint)[] Guests =
        {
            ("Hasan", new Color(.32f, .45f, .65f)),
            ("Cemal", new Color(.69f, .23f, .18f)),
            ("Hüseyin", new Color(.82f, .55f, .19f))
        };

        private readonly MainCharacterMovement owner;
        private readonly ShopDoor door;
        private readonly ShopFurniturePlacement furniture;
        private readonly Grid grid;
        private readonly Bounds floor;
        private readonly MaterialPropertyBlock colors = new();
        private CustomerRoute route;
        private Stage stage;
        private int visit;
        private int target;
        private float distance;
        private float timer;
        private SpriteRenderer guest;
        private GameObject glass;
        private GameObject tray;
        private int sips;

        private void HoldTray()
        {
            Vector3 right=owner.transform.right;
            float hand=owner.GetComponent<SpriteRenderer>().flipX ? -1 : 1;
            tray.transform.position=owner.transform.position+right*(.205f*hand)
                +owner.transform.up*.041f-owner.transform.forward*.49f;
        }
        private bool waiting;
        internal bool Closing { get; private set; }
        internal bool Finished => Closing && stage == Stage.BetweenVisits;
        internal int Sales { get; private set; }
        internal string Name => Guests[visit % Guests.Length].name;
        internal string Hint => waiting ? "Geçişi açmak için biraz kenara çekil." : stage switch
        {
            Stage.Entering => Name + " içeri giriyor.",
            Stage.Ordered => "Ocağa git ve E ile çay hazırla.",
            Stage.Carrying => "Masaya yaklaş ve E ile servis et.",
            Stage.Drinking => Name + " çayını içiyor.",
            Stage.Leaving => Name + " çıkıyor.",
            _ => "Yeni müşteri bekleniyor."
        };

        internal Transform Marker => stage switch
        {
            Stage.Ordered => route.Stoves[0].transform.Find("Görünüm"),
            Stage.Carrying => route.Table.transform,
            _ => null
        };

        internal string MarkerText => stage == Stage.Ordered ? "Çay ocağı" : "Servis";
        internal float MarkerHeight => stage == Stage.Ordered ? 2f : .92f;
        internal Transform Order => stage == Stage.Ordered || stage == Stage.Carrying
            ? guest.transform : null;

        internal ShopService(MainCharacterMovement owner, ShopDoor door, ShopFurniturePlacement furniture,
            Grid grid, Bounds floor)
        {
            this.owner = owner;
            this.door = door;
            this.furniture = furniture;
            this.grid = grid;
            this.floor = floor;
        }

        internal string Open()
        {
            route = new CustomerRoute();
            string error = route.Find(grid, floor, door, furniture, visit);
            if (error != null)
                return error;
            furniture.InService = true;
            stage = Stage.Entering;
            distance = 0;
            target = 1;
            guest = new GameObject(Name).AddComponent<SpriteRenderer>();
            guest.transform.SetPositionAndRotation(route.Points[0], owner.transform.rotation);
            guest.sharedMaterial = owner.GetComponent<SpriteRenderer>().sharedMaterial;
            colors.SetColor("_ApronColor", Guests[visit % Guests.Length].tint);
            colors.SetFloat("_ContactShadowTop", 0f);
            Pose(route.Points[1] - route.Points[0]);
            return null;
        }

        private void Pose(Vector3 travel, int? seat = null)
        {
            guest.sprite = owner.CustomerPose(travel, distance, seat, out bool flip);
            guest.flipX = flip;
            Vector3 feet = guest.transform.position;
            feet.z = floor.center.z;
            colors.SetFloat("_InteriorDepth", floor.Contains(feet) ? 1f : 0f);
            guest.SetPropertyBlock(colors);
        }

        private bool Near(BoxCollider item) =>
            floor.Contains(new Vector3(owner.transform.position.x, owner.transform.position.y, floor.center.z)) &&
            ((Vector2)(owner.transform.position - item.transform.position)).sqrMagnitude <= 1.5f * 1.5f;

        internal void Tick(float dt, bool interact)
        {
            timer -= dt;
            switch (stage)
            {
                case Stage.Entering:
                case Stage.Leaving:
                    Walk(dt);
                    break;
                case Stage.Carrying:
                    HoldTray();
                    if (interact && (Near(route.Table) || Near(route.Seat)))
                    {
                        var table = route.Table;
                        glass.transform.SetParent(table.transform,true);
                        glass.transform.localScale=Vector3.one;
                        Vector3 towardSeat=route.Seat.transform.position-table.transform.position;
                        int design=ShopFurniturePlacement.DesignOf(table);
                        float z=design>=11?.797f:design==10?.837f:design==0?.779f:.80f;
                        glass.transform.localPosition=Vector3.forward*(z*ShopFurniturePlacement.TableScale)
                            +towardSeat.normalized*(design>=8?.13f:.21f);
                        Object.Destroy(tray);
                        sips=0;
                        timer = 4f;
                        stage = Stage.Drinking;
                    }
                    break;
                case Stage.Drinking:
                    int sip=timer<.75f?2:timer<2.5f?1:0;
                    if(sip!=sips)
                    {
                        sips=sip;
                        CafeModels.DrinkLevel(glass,teaRatio,sip==1?.5f:.025f);
                    }
                    if (timer <= 0f)
                    {
                        Sales++;
                        Revenue += TeaPrice + 3 * stars;
                        Leave();
                    }
                    break;
                case Stage.BetweenVisits:
                    if (!Closing && timer <= 0)
                    {
                        visit++;
                        if (Open() != null)
                            Closing = true;
                    }
                    break;
            }
        }

        private void Walk(float dt)
        {
            bool entering = stage == Stage.Entering;
            int crossing = entering ? CustomerRoute.Entrance : CustomerRoute.Outside;
            Vector3 current = guest.transform.position;
            Vector3 goal = route.Points[target];
            Vector3 next = Vector3.MoveTowards(current, goal, 1.95f * dt);
            waiting = Vector2.Distance(next, owner.transform.position) < .38f &&
                      Vector2.Distance(next, owner.transform.position) < Vector2.Distance(current, owner.transform.position);
            if (waiting)
                return;
            if (target == crossing && !door.RequestPassage(current))
            {
                waiting = door.SwingBlocked;
                return;
            }
            guest.transform.position = next;
            distance += Vector3.Distance(current, next);
            Pose(goal - current);
            if (next != goal)
                return;

            if ((!entering && target == CustomerRoute.Outside) ||
                (entering && target == CustomerRoute.Entrance + 1))
                door.EndPassage();

            if (entering && target == route.Points.Count - 1)
            {
                guest.transform.position = ShopFurniturePlacement.SeatedSpriteOrigin(route.Seat);
                Pose(Vector3.zero, ShopFurniturePlacement.DirectionOf(route.Seat));
                ShopFurniturePlacement.ShadeOccupiedSeat(route.Seat, true);
                stage = Stage.Ordered;
            }
            else if (!entering && target == 0)
            {
                Object.Destroy(guest.gameObject);
                stage = Stage.BetweenVisits;
                timer = 2f;
            }
            else
                target += entering ? 1 : -1;
        }

        internal void Close()
        {
            Closing = true;
            if (stage == Stage.Entering)
            {
                // Backtrack from the current position, even halfway through the doorway.
                stage = Stage.Leaving;
                target--;
                if (target == CustomerRoute.Outside &&
                    Vector3.Distance(guest.transform.position, route.Points[target]) < .01f)
                {
                    door.EndPassage();
                    target--;
                }
            }
            else if (stage == Stage.Ordered || stage == Stage.Carrying)
                Leave();
        }

        private void Leave()
        {
            if (tray) Object.Destroy(tray);
            if (glass != null)
                Object.Destroy(glass);
            ShopFurniturePlacement.ShadeOccupiedSeat(route.Seat, false);
            guest.transform.position = route.Points[route.Points.Count - 1];
            target = route.Points.Count - 2;
            stage = Stage.Leaving;
            Pose(route.Points[target] - guest.transform.position);
        }

        internal void Dispose()
        {
            if (tray) Object.Destroy(tray);
            if (door != null)
                door.EndPassage();
            if (furniture != null)
                furniture.InService = false;
            if (route?.Seat != null)
                ShopFurniturePlacement.ShadeOccupiedSeat(route.Seat, false);
            if (guest != null)
                Object.Destroy(guest.gameObject);
            if (glass != null)
                Object.Destroy(glass);
        }
    }
}
