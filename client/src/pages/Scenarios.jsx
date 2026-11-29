import DashboardShell from "../components/DashboardShell.jsx";

function Scenarios() {
  return (
    <DashboardShell active="scenarios" title="My Scenarios">
      <p>
        Saved-scenario persistence is not built yet — this page is a placeholder until scenario
        save/list endpoints exist on the server.
      </p>
    </DashboardShell>
  );
}

export default Scenarios;
