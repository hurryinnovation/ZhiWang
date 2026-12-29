// Timing prototype based on src/OrcaChat.cs. Cache UIA properties for one scan
// only. Re-check selection, focus and aria-current on the live controls.
// Windows accessibility adapter for Orca native chat. No global clicks, typing, clipboard
// access or injected scripts. The PID comes from Orca's local status command.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Automation;
using Accessibility;

public sealed class ZhiwangChat
{
    const int ListItemRole = 34, TextRole = 41, ButtonRole = 43;
    readonly IntPtr window;
    readonly AutomationElement document;
    readonly string workspace, title, text, preview;
    readonly int index, total;

    ZhiwangChat(IntPtr window, string workspace, string title, int index, int total, string text, string preview)
    {
        this.window = window;
        this.workspace = workspace;
        var app = AutomationElement.FromHandle(window);
        document = app.FindFirst(TreeScope.Descendants, TypeIs(ControlType.Document));
        this.title = Normalize(title);
        this.index = index;
        this.total = total;
        this.text = Normalize(text);
        this.preview = Normalize(preview);
    }

    public static string Navigate(int pid, string workspace, string title, int index, int total, string text, string preview,
                                  bool open, string[] historyIds)
    {
        using (var process = Process.GetProcessById(pid))
        {
            var handle = process.MainWindowHandle;
            if (!String.Equals(process.ProcessName, "Orca", StringComparison.OrdinalIgnoreCase) ||
                handle == IntPtr.Zero || IsIconic(handle) || GetForegroundWindow() != handle) return "window";
            var chat = new ZhiwangChat(handle, workspace, title, index, total, text, preview);
            if (chat.document == null || chat.title.Length == 0) return "window";
            if (chat.WorkspaceChanged()) return "changed";
            return open ? chat.Jump() : chat.Restore(historyIds);
        }
    }

    static string Normalize(string value)
    {
        return Regex.Replace(value ?? "", @"\s+", " ").Trim();
    }

    static Condition TypeIs(ControlType type)
    {
        return new PropertyCondition(AutomationElement.ControlTypeProperty, type);
    }

    // Never follow controls inside plugin frames, browsers or embedded editors.
    bool Native(AutomationElement el)
    {
        for (var p = el; p != null; p = TreeWalker.RawViewWalker.GetParent(p))
            if (p.Current.ControlType == ControlType.Document) return Automation.Compare(p, document);
        return false;
    }

    IEnumerable<AutomationElement> Controls(ControlType type)
    {
        // Read the filtering property in the same call as FindAll. Otherwise
        // every control, including hundreds inside the board, costs a round trip.
        var cache = new CacheRequest();
        cache.Add(type == ControlType.Button ? AutomationElement.ClassNameProperty :
                  type == ControlType.ListItem ? AutomationElement.AutomationIdProperty :
                  AutomationElement.NameProperty);
        using (cache.Activate())
            return document.FindAll(TreeScope.Descendants, TypeIs(type)).Cast<AutomationElement>();
    }

    // The service verifies the main-window workspace before and after the
    // operation. Also stop mid-operation if the visible sidebar contradicts it.
    bool WorkspaceChanged()
    {
        foreach (var item in Controls(ControlType.ListItem))
        {
            var id = item.Cached.AutomationId;
            if (!id.StartsWith("worktree-list-option-", StringComparison.Ordinal) || item.Current.IsOffscreen) continue;
            var peer = AccessiblePeer(item, ListItemRole);
            if (peer != null && IsCurrent(peer, "page") && Native(item))
                return !Uri.UnescapeDataString(item.Current.AutomationId).EndsWith("local|" + workspace, StringComparison.Ordinal);
        }
        return false;
    }

    List<AutomationElement> Tabs()
    {
        var tabs = new List<AutomationElement>();
        // Resolve the owning tab from its exact close-button label. The
        // close button is never invoked. Pinned and localized tabs can
        // lack that label, in which case use the full tab search.
        var condition = new AndCondition(TypeIs(ControlType.Button),
            new PropertyCondition(AutomationElement.NameProperty, "关闭选项卡 " + title));
        var owners = document.FindAll(TreeScope.Descendants, condition).Cast<AutomationElement>()
            .Select(b => FindParent(b, "h-pill")).Where(b => b != null).ToList();
        if (owners.Count > 0) MatchTabs(owners, tabs);
        if (tabs.Count == 0) MatchTabs(Controls(ControlType.Button)
            .Where(b => b.Cached.ClassName.Contains(" h-pill ")), tabs);
        return tabs;
    }

    void MatchTabs(IEnumerable<AutomationElement> candidates, List<AutomationElement> tabs)
    {
        foreach (var button in candidates)
        {
            var c = button.Current;
            string classes = c.ClassName;
            if (!classes.Contains(" h-pill ") || !classes.Contains("cursor-pointer") ||
                !Normalize(c.Name).Contains(title) || !Native(button)) continue;
            if (c.IsOffscreen)
            {
                object pattern;
                if (!button.TryGetCurrentPattern(ScrollItemPattern.Pattern, out pattern)) continue;
                ((ScrollItemPattern)pattern).ScrollIntoView();
                Thread.Sleep(90);
            }
            var tab = AccessiblePeer(button);
            if (tab == null) continue;
            // The tab name also contains the agent status and a nested close
            // button. Match its actual text child, never a substring of either.
            foreach (var child in Children(tab))
                if (Role(child) == TextRole && Normalize(child.get_accName(0)) == title)
                {
                    tabs.Add(button);
                    break;
                }
        }
    }

    static bool Selected(AutomationElement tab)
    {
        var classes = " " + tab.Current.ClassName + " ";
        return classes.Contains(" bg-pill-active-bg ") || classes.Contains(" text-tab-active-foreground ");
    }

    static readonly Regex Label = new Regex(
        @"^(?:第\s*(\d+)\s*[条則](?:消息|訊息)\s*[,，]\s*共\s*(\d+)\s*[条則]|Message\s+(\d+)\s+of\s+(\d+))\s*[:：]\s*(.*)$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    int Position(string name)
    {
        var m = Label.Match(Normalize(name));
        if (!m.Success) return 0;
        int start = m.Groups[1].Success ? 1 : 3;
        int position;
        if (m.Groups[start+1].Value != total.ToString() || !Int32.TryParse(m.Groups[start].Value, out position)) return 0;
        if (position != index) return position;
        string caption = m.Groups[5].Value;
        // Virtualized messages can initially have only an outline caption.
        if (preview.Length > 0 && caption == preview) return index;
        bool matches = text.Length > 0 ? caption == text :
            Regex.IsMatch(caption, "^(Image attachment|Message|图片附件|圖片附件|消息|訊息)$");
        return matches ? index : 0;
    }

    static IEnumerable<AutomationElement> Ticks(AutomationElement rail)
    {
        return rail.FindAll(TreeScope.Children, TypeIs(ControlType.Button)).Cast<AutomationElement>();
    }

    // In split view each group can have an active tab. Orca renders the chat
    // panes in a separate layer, so scope the semantic toolbar by its group's
    // actual bounds. Never use the first toolbar found in the main window.
    List<AutomationElement> Rails(AutomationElement tab)
    {
        var group = FindParent(tab, "group/tab-group");
        if (group == null) return new List<AutomationElement>();
        var bounds = group.Current.BoundingRectangle;
        return Controls(ControlType.ToolBar).Where(r =>
            new[] { "你的消息", "你的訊息", "Your messages" }.Contains(r.Current.Name) &&
            !r.Current.IsOffscreen && bounds.Contains(r.Current.BoundingRectangle) && Native(r)).ToList();
    }

    // A long chat samples up to 20 ticks. Focus a neighbour and use the
    // rail's own Up/Down navigation to materialize the omitted button.
    // The only messages are arrow keys sent to this specific foreground
    // window, and only while the expected rail button still has focus.
    void RevealTick(AutomationElement rail)
    {
        var visible = Ticks(rail).Select(b => new { Button = b, Number = Position(b.Current.Name) })
            .Where(t => t.Number > 0).OrderBy(t => Math.Abs(t.Number - index)).ToList();
        if (visible.Count < 2 || visible.Count >= total || visible[0].Number == index ||
            GetForegroundWindow() != window) return;
        var nearest = visible[0];
        nearest.Button.SetFocus();
        int expected = nearest.Number;
        for (int n = 0; n < 24; n++)
        {
            // Focus moves asynchronously. Continue as soon as the new
            // marker is ready, but never send a key while another UI owns it.
            var wait = Stopwatch.StartNew();
            AutomationElement focused;
            do {
                Thread.Sleep(12);
                if (GetForegroundWindow() != window || wait.ElapsedMilliseconds > 240) return;
                focused = AutomationElement.FocusedElement;
            } while (focused == null || Position(focused.Current.Name) != expected);
            if (expected == index || !Ticks(rail).Any(b => Automation.Compare(b, focused))) return;
            var actual = AutomationElement.FocusedElement;
            if (GetForegroundWindow() != window || actual == null || !Automation.Compare(focused, actual)) return;
            int direction = Math.Sign(index - expected);
            int key = direction > 0 ? 0x28 : 0x26;
            if (!PostMessage(window, 0x100, (IntPtr)key, (IntPtr)1)) return;
            PostMessage(window, 0x101, (IntPtr)key, (IntPtr)unchecked((int)0xc0000001));
            expected += direction;
        }
    }

    static bool Invoke(AutomationElement button)
    {
        object pattern;
        if (button == null || !button.Current.IsEnabled ||
            !button.TryGetCurrentPattern(InvokePattern.Pattern, out pattern)) return false;
        ((InvokePattern)pattern).Invoke();
        return true;
    }

    static bool IsPanel(AutomationElement button)
    {
        // Orca keeps the headers in the accessibility tree offscreen when
        // the sidebar is collapsed.
        return button.Cached.ClassName.Contains("right-sidebar-header-no-drag") &&
            !button.Current.IsOffscreen;
    }

    static bool AgentPanel(AutomationElement button)
    {
        return new[] { "智能体", "代理程式", "Agents" }.Contains(button.Current.Name);
    }

    AutomationElement ActivePanel()
    {
        return Controls(ControlType.Button).FirstOrDefault(b =>
            IsPanel(b) && Selected(b) && Native(b));
    }

    bool SidebarVisible()
    {
        return Controls(ControlType.Button).Any(b => IsPanel(b) && Native(b));
    }

    static AutomationElement FindParent(AutomationElement child, string className)
    {
        for (var p = child; p != null; p = TreeWalker.RawViewWalker.GetParent(p))
        {
            if (p.Current.ControlType == ControlType.Document) break;
            if ((" " + p.Current.ClassName + " ").Contains(" " + className + " ")) return p;
        }
        return null;
    }

    List<AutomationElement> HistoryRows()
    {
        var rows = new Dictionary<string, AutomationElement>();
        foreach (var label in Controls(ControlType.Text))
        {
            if (Normalize(label.Cached.Name) != title || !Native(label)) continue;
            var row = FindParent(label, "ai-vault-session-row");
            if (row != null) rows[String.Join(".", row.GetRuntimeId())] = row;
        }
        return rows.Values.ToList();
    }

    static AutomationElement Details(AutomationElement row)
    {
        return row.FindAll(TreeScope.Descendants, Condition.TrueCondition).Cast<AutomationElement>()
            .FirstOrDefault(el => el.Current.AutomationId.StartsWith("ai-vault-session-details-local-", StringComparison.Ordinal));
    }

    // Expand the row to read Orca's session-specific details id. A label or a
    // screen position alone is never sufficient to restore a conversation.
    bool Resume(AutomationElement row, string[] historyIds)
    {
        var toggle = row.FindAll(TreeScope.Descendants, TypeIs(ControlType.Button))
            .Cast<AutomationElement>().FirstOrDefault(b =>
                Regex.IsMatch(b.Current.Name, @"(会话详情|工作階段詳情|session details)$", RegexOptions.IgnoreCase));
        object pattern;
        if (toggle == null || !toggle.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out pattern)) return false;
        var expanded = (ExpandCollapsePattern)pattern;
        bool openedHere = expanded.Current.ExpandCollapseState == ExpandCollapseState.Collapsed;
        try
        {
            if (openedHere) expanded.Expand();
            AutomationElement details = null;
            for (int i = 0; i < 8 && details == null; i++)
            {
                if (i > 0) Thread.Sleep(85);
                details = Details(row);
            }
            if (details == null) return false;
            string id = "-" + details.Current.AutomationId + "-";
            if (!historyIds.Any(token => id.Contains("-" + token + "-"))) return false;
            var actions = details.FindAll(TreeScope.Descendants, TypeIs(ControlType.Button))
                .Cast<AutomationElement>().ToList();
            var restore = actions.Where(b =>
                new[] { "在工作树中恢复", "在工作樹中恢復", "Resume in Worktree" }.Contains(b.Current.Name)).ToList();
            // A terminal history row offers a new chat instead. The other
            // button identifies a native chat but must never be invoked.
            bool native = actions.Any(b =>
                new[] { "在新终端中恢复", "在新終端機中恢復", "Resume in New Terminal" }.Contains(b.Current.Name));
            return native && restore.Count == 1 && Native(restore[0]) && !WorkspaceChanged() &&
                GetForegroundWindow() == window && Invoke(restore[0]);
        }
        finally
        {
            if (openedHere)
            {
                try { if (expanded.Current.ExpandCollapseState == ExpandCollapseState.Expanded) expanded.Collapse(); }
                catch (ElementNotAvailableException) { }
            }
        }
    }

    AutomationElement SidebarToggle()
    {
        return Controls(ControlType.Button).FirstOrDefault(b => b.Cached.ClassName.Contains("sidebar-toggle") &&
            new[] { "切换右侧边栏", "切換右側邊欄", "Toggle right sidebar" }.Contains(b.Current.Name) && Native(b));
    }

    string Restore(string[] historyIds)
    {
        var previous = ActivePanel();
        if (previous != null) return RestoreFromHistory(previous, historyIds);
        // Do not toggle an already visible sidebar with an unrecognized tab layout.
        if (SidebarVisible() || !Invoke(SidebarToggle())) return "history";
        try
        {
            for (int i = 0; i < 8 && previous == null; i++)
            {
                Thread.Sleep(110);
                previous = ActivePanel();
            }
            return previous == null ? "history" : RestoreFromHistory(previous, historyIds);
        }
        finally
        {
            if (SidebarVisible() && !WorkspaceChanged()) Invoke(SidebarToggle());
        }
    }

    string RestoreFromHistory(AutomationElement previous, string[] historyIds)
    {
        var panel = Controls(ControlType.Button).FirstOrDefault(b => IsPanel(b) && AgentPanel(b) && Native(b));
        if (panel == null) return "history";
        string previousName = previous.Current.Name;
        bool switched = !AgentPanel(previous);
        try
        {
            if (switched && !Invoke(panel)) return "history";
            var clock = Stopwatch.StartNew();
            while (clock.ElapsedMilliseconds < 4500)
            {
                Thread.Sleep(65);
                if (GetForegroundWindow() != window) return "window";
                if (!Controls(ControlType.Group).Any(g => NativeHistoryScope(g.Cached.Name) && Native(g))) continue;
                var rows = HistoryRows();
                if (rows.Count == 0) continue;
                foreach (var row in rows)
                    if (Resume(row, historyIds)) return "requested";
                return "closed";
            }
            return "history";
        }
        finally
        {
            // Restore the sidebar the person was using, unless they moved it.
            if (switched)
            {
                var current = ActivePanel();
                if (current != null && AgentPanel(current) && !WorkspaceChanged())
                    Invoke(Controls(ControlType.Button).FirstOrDefault(b =>
                        IsPanel(b) && b.Current.Name == previousName && Native(b)));
            }
        }
    }

    static bool NativeHistoryScope(string name)
    {
        return name == "会话历史范围：当前工作区" || name == "工作階段歷史範圍：目前工作區" ||
            String.Equals(name, "Session History scope: current workspace", StringComparison.OrdinalIgnoreCase);
    }

    string Jump()
    {
        // A wide board can hide the message rail entirely. Give the chat
        // room for the jump, then return the sidebar to its previous width.
        bool collapsedHere = false;
        try { return Locate(ref collapsedHere); }
        finally
        {
            if (collapsedHere && !WorkspaceChanged() && !SidebarVisible() && Invoke(SidebarToggle()))
                Thread.Sleep(260);
        }
    }

    string Locate(ref bool collapsedHere)
    {
        var clock = Stopwatch.StartNew();
        string reason = "tab";
        bool activated = false, clicked = false, triedReveal = false, checkedWidth = false;
        AutomationElement selected = null;
        int confirmed = 0;
        do
        {
            try
            {
                if (IsIconic(window) || GetForegroundWindow() != window) return "window";
                // Reuse only a verified tab within this request. A changed
                // selection, title or layout must invalidate it immediately.
                var tabs = selected != null && Selected(selected) && !selected.Current.IsOffscreen &&
                    Normalize(selected.Current.Name).Contains(title) && Native(selected)
                    ? new List<AutomationElement>{selected} : Tabs();
                if (tabs.Count > 1) return "ambiguous";
                if (tabs.Count == 1 && !Selected(tabs[0]) && !activated)
                {
                    if (WorkspaceChanged()) return "changed";
                    var tab = AccessiblePeer(tabs[0]);
                    if (tab == null) return "tab";
                    tab.accDoDefaultAction(0);
                    activated = true;
                }
                else if (tabs.Count == 1 && Selected(tabs[0]))
                {
                    selected = tabs[0];
                    reason = "rail";
                    var rails = Rails(tabs[0]);
                    if (rails.Count > 1) return "ambiguous";
                    if (rails.Count == 0 && !checkedWidth && !clicked && clock.ElapsedMilliseconds >= 500)
                    {
                        checkedWidth = true;
                        if (WorkspaceChanged()) return "changed";
                        if (SidebarVisible() && GetForegroundWindow() == window && Invoke(SidebarToggle()))
                        {
                            collapsedHere = true;
                            Thread.Sleep(260);
                            continue;
                        }
                    }
                    if (rails.Count == 1)
                    {
                        reason = "turn";
                        var markers = Ticks(rails[0]).ToList();
                        var buttons = markers.Where(b => Position(b.Current.Name) == index).ToList();
                        if (buttons.Count == 0 && !triedReveal && !clicked && markers.Count >= 2 && markers.Count < total)
                        {
                            triedReveal = true;
                            RevealTick(rails[0]);
                            buttons = Ticks(rails[0]).Where(b => Position(b.Current.Name) == index).ToList();
                        }
                        if (buttons.Count > 1) return "ambiguous";
                        if (buttons.Count == 1)
                        {
                            var tick = AccessiblePeer(buttons[0]);
                            if (tick == null || Position(tick.get_accName(0)) != index) return "turn";
                            // Always invoke, even if aria-current already points at
                            // this turn: the viewport may be deep inside its reply.
                            if (!clicked)
                            {
                                if (WorkspaceChanged()) return "changed";
                                tick.accDoDefaultAction(0);
                                clicked = true;
                                Thread.Sleep(45);
                            }
                            else if (IsCurrent(tick, "true"))
                            {
                                if (++confirmed == 2)
                                {
                                    var current = AccessiblePeer(selected);
                                    if (current == null || !Selected(selected) || !Children(current).Any(child =>
                                        Role(child) == TextRole && Normalize(child.get_accName(0)) == title))
                                        return "tab";
                                    return "located";
                                }
                            }
                            else confirmed = 0;
                        }
                    }
                }
                else if (clicked && tabs.Count == 1) return "tab";
                else confirmed = 0;
            }
            catch (ElementNotAvailableException) { selected = null; confirmed = 0; }
            catch (COMException) { selected = null; confirmed = 0; }
            Thread.Sleep(confirmed > 0 ? 65 : 35);
        } while (clock.ElapsedMilliseconds < 9000);
        return reason;
    }

    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr handle);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr key, IntPtr flags);
    delegate bool ChildWindow(IntPtr handle, IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr window, ChildWindow visit, IntPtr arg);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(IntPtr handle, StringBuilder text, int limit);
    [DllImport("oleacc.dll")]
    static extern int AccessibleObjectFromWindow(IntPtr hwnd, uint objectId, ref Guid iid,
        [MarshalAs(UnmanagedType.Interface)] out IAccessible result);
    [DllImport("oleacc.dll")]
    static extern int AccessibleChildren(IAccessible container, int start, int count,
        [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex=2)] object[] children, out int fetched);

    static int Role(IAccessible node) { return Convert.ToInt32(node.get_accRole(0)); }

    static IEnumerable<IAccessible> Children(IAccessible parent)
    {
        int count = parent.accChildCount, fetched;
        var children = new object[count];
        if (count > 0 && AccessibleChildren(parent, 0, count, children, out fetched) >= 0)
            for (int n = 0; n < fetched; n++)
                if (children[n] is IAccessible) yield return (IAccessible)children[n];
    }

    // UI Automation in Windows PowerShell does not expose aria-current, or
    // InvokePattern on the currently expanded rail button. Resolve the same
    // control in Chromium's MSAA tree, then invoke its own accessible action.
    // Coordinates are only used for hit testing, never to dispatch an input.
    IAccessible AccessiblePeer(AutomationElement button, int role = ButtonRole)
    {
        var box = button.Current.BoundingRectangle;
        if (box.IsEmpty || !button.Current.IsEnabled) return null;
        var views = new List<IntPtr>();
        EnumChildWindows(window, (h, unused) => {
            var name = new StringBuilder(100);
            GetClassName(h, name, name.Capacity);
            if (name.ToString() == "Chrome_RenderWidgetHostHWND") views.Add(h);
            return true;
        }, IntPtr.Zero);
        foreach (var view in views)
        {
            IAccessible root;
            Guid iid = typeof(IAccessible).GUID;
            if (AccessibleObjectFromWindow(view, 0xfffffffc, ref iid, out root) != 0 || root == null) continue;
            var hit = root.accHitTest((int)(box.X + box.Width/2), (int)(box.Y + box.Height/2)) as IAccessible;
            for (int i = 0; hit != null && i < 12; i++, hit = hit.accParent as IAccessible)
            {
                if (Role(hit) != role || (hit.get_accName(0) ?? "") != button.Current.Name) continue;
                int x, y, w, h;
                hit.accLocation(out x, out y, out w, out h, 0);
                if (Math.Abs(x - box.X) <= 2 && Math.Abs(y - box.Y) <= 2 &&
                    Math.Abs(w - box.Width) <= 2 && Math.Abs(h - box.Height) <= 2) return hit;
            }
        }
        return null;
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("6D5140C1-7436-11CE-8034-00AA006009FA")]
    interface ServiceProvider
    {
        [PreserveSig] int QueryService(ref Guid service, ref Guid iid, out IntPtr result);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("E89F726E-C4F4-4C19-BB19-B647D7FA8478")]
    interface Accessible2
    {
        // Unused IDispatch, IAccessible and IAccessible2 vtable entries before get_attributes.
        void GetTypeInfoCount(); void GetTypeInfo(); void GetIDsOfNames(); void Invoke();
        void Parent(); void ChildCount(); void Child(); void Name(); void Value(); void Description();
        void Role(); void State(); void Help(); void HelpTopic(); void Shortcut(); void Focus();
        void Selection(); void DefaultAction(); void Select(); void Location(); void Navigate();
        void HitTest(); void DoDefaultAction(); void SetName(); void SetValue();
        void RelationCount(); void Relation(); void Relations(); void Role2(); void ScrollTo();
        void ScrollToPoint(); void GroupPosition(); void States(); void ExtendedRole();
        void LocalizedExtendedRole(); void ExtendedStateCount(); void ExtendedStates();
        void LocalizedExtendedStates(); void UniqueId(); void WindowHandle(); void IndexInParent(); void Locale();
        [PreserveSig] int GetAttributes([MarshalAs(UnmanagedType.BStr)] out string attributes);
    }

    static bool IsCurrent(IAccessible button, string value)
    {
        var sp = button as ServiceProvider;
        if (sp == null) return false;
        Guid service = typeof(IAccessible).GUID, iid = typeof(Accessible2).GUID;
        IntPtr ptr;
        if (sp.QueryService(ref service, ref iid, out ptr) != 0 || ptr == IntPtr.Zero) return false;
        try
        {
            var el = (Accessible2)Marshal.GetObjectForIUnknown(ptr);
            string attrs;
            return el.GetAttributes(out attrs) == 0 && attrs != null &&
                attrs.Contains(";current:" + value + ";") && !attrs.Contains(";busy:true;");
        }
        finally { Marshal.Release(ptr); }
    }
}
