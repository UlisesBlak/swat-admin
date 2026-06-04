"use client";
import { useEffect, useState, useRef } from "react";
import { db } from "../../lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import "bootstrap/dist/css/bootstrap.min.css";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function AdminDashboard() {
  const [kpis, setKpis] = useState(null);

  useEffect(() => { cargarKPIs(); }, []);

  async function cargarKPIs() {
    const snapJugadores = await getDocs(collection(db, "jugadores"));
    const jugadores = snapJugadores.docs.map((d) => d.data());
    const totalJugadores = jugadores.length;

    const hoyInicio = new Date();
    hoyInicio.setHours(0, 0, 0, 0);

    const jugadoresNuevosHoy = jugadores.filter((j) => {
      const fecha = j.fecha_creacion?.toDate();
      return fecha && fecha >= hoyInicio;
    }).length;

    const rangoPromedio = totalJugadores > 0
      ? (jugadores.reduce((acc, j) => acc + (j.rango || 0), 0) / totalJugadores).toFixed(1)
      : 0;

    const snapPartidas = await getDocs(collection(db, "partidas"));
    const partidas = snapPartidas.docs.map((d) => d.data());
    const totalPartidas = partidas.length;

    const partidasHoy = partidas.filter((p) => {
      const fecha = p.fecha_creacion?.toDate();
      return fecha && fecha >= hoyInicio;
    }).length;

    const victorias = partidas.filter((p) => p.resultado === 1).length;
    const derrotas = totalPartidas - victorias;
    const tasaVictoriaGlobal = totalPartidas > 0
      ? ((victorias / totalPartidas) * 100).toFixed(1)
      : 0;

    const promedioBasjas = totalPartidas > 0
      ? (partidas.reduce((acc, p) => acc + (p.bajas || 0), 0) / totalPartidas).toFixed(1)
      : 0;

    const statsPorNivel = {};
    partidas.forEach((p) => {
      if (!statsPorNivel[p.nivel]) statsPorNivel[p.nivel] = { total: 0, victorias: 0 };
      statsPorNivel[p.nivel].total += 1;
      if (p.resultado === 1) statsPorNivel[p.nivel].victorias += 1;
    });

    const nivelMasJugado = Object.entries(statsPorNivel)
      .sort((a, b) => b[1].total - a[1].total)[0]?.[0] || "Sin datos";

    const nivelMasDificil = Object.entries(statsPorNivel)
      .sort((a, b) => (a[1].victorias / a[1].total) - (b[1].victorias / b[1].total))[0]?.[0] || "Sin datos";

    const conteoUnidades = {};
    partidas.forEach((p) => {
      (p.unidades?.split(",").filter(Boolean) || []).forEach((u) => {
        const nombre = u.trim();
        conteoUnidades[nombre] = (conteoUnidades[nombre] || 0) + 1;
      });
    });
    const unidadMasUsada = Object.entries(conteoUnidades)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || "Sin datos";

    const topPartida = [...partidas].sort((a, b) => b.score - a.score)[0];
    const topJugador = topPartida
      ? `${topPartida.nombre_jugador} — ${topPartida.score} pts`
      : "Sin datos";

    const partidasPorJugador = {};
    partidas.forEach((p) => {
      partidasPorJugador[p.nombre_jugador] = (partidasPorJugador[p.nombre_jugador] || 0) + 1;
    });
    const jugadorMasActivo = Object.entries(partidasPorJugador)
      .sort((a, b) => b[1] - a[1])[0];
    const jugadorMasActivoTexto = jugadorMasActivo
      ? `${jugadorMasActivo[0]} — ${jugadorMasActivo[1]} partidas`
      : "Sin datos";

    // Datos para gráficas
    const nivelesLabels = Object.keys(statsPorNivel);
    const nivelesData = nivelesLabels.map((n) => statsPorNivel[n].total);
    const unidadesLabels = Object.keys(conteoUnidades);
    const unidadesData = unidadesLabels.map((u) => conteoUnidades[u]);

    setKpis({
      totalJugadores, jugadoresNuevosHoy, rangoPromedio,
      totalPartidas, partidasHoy, tasaVictoriaGlobal,
      promedioBasjas, nivelMasJugado, nivelMasDificil,
      unidadMasUsada, topJugador, jugadorMasActivoTexto,
      victorias, derrotas,
      nivelesLabels, nivelesData,
      unidadesLabels, unidadesData,
    });
  }

  if (!kpis) {
    return (
      <main style={styles.page}>
        <div style={{ textAlign: "center", color: "#94a3b8", paddingTop: "20vh" }}>
          <div className="spinner-border text-light mb-3" role="status"></div>
          <p style={{ fontSize: "14px" }}>Cargando datos desde Firestore...</p>
        </div>
      </main>
    );
  }

  const barData = {
    labels: kpis.nivelesLabels,
    datasets: [{
      label: "Partidas jugadas",
      data: kpis.nivelesData,
      backgroundColor: ["#3b82f6", "#8b5cf6", "#ef4444"],
      borderRadius: 6,
    }],
  };

  const doughnutData = {
    labels: ["Victorias", "Derrotas"],
    datasets: [{
      data: [kpis.victorias, kpis.derrotas],
      backgroundColor: ["#10b981", "#ef4444"],
      borderWidth: 0,
    }],
  };

  const unidadesBarData = {
    labels: kpis.unidadesLabels,
    datasets: [{
      label: "Usos",
      data: kpis.unidadesData,
      backgroundColor: ["#f59e0b", "#06b6d4", "#8b5cf6"],
      borderRadius: 6,
    }],
  };

  const chartOptions = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: "#94a3b8" }, grid: { color: "#1e293b" } },
      y: { ticks: { color: "#94a3b8" }, grid: { color: "#334155" } },
    },
  };

  const doughnutOptions = {
    responsive: true,
    cutout: "70%",
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: { color: "#94a3b8", padding: 16, font: { size: 13 } },
      },
    },
  };

  return (
    <main style={styles.page}>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>S.W.A.T  Admin Dashboard</h1>
            <p style={styles.subtitle}>Panel de control</p>
          </div>
          <button
            onClick={() => { setKpis(null); cargarKPIs(); }}
            style={styles.refreshBtn}
          >
            Actualizar datos
          </button>
        </div>

        {/* Sección jugadores */}
        <SectionLabel text="Jugadores" />
        <div style={styles.grid4}>
          <KPICard titulo="Total registrados" valor={kpis.totalJugadores} color="#3b82f6" />
          <KPICard titulo="Nuevos hoy" valor={kpis.jugadoresNuevosHoy} color="#10b981" />
          <KPICard titulo="Rango promedio" valor={kpis.rangoPromedio} color="#06b6d4" />
          <KPICard titulo="Jugador más activo" valor={kpis.jugadorMasActivoTexto} color="#f59e0b" small />
        </div>

        {/* Sección partidas */}
        <SectionLabel text="Partidas" />
        <div style={styles.grid4}>
          <KPICard titulo="Total de partidas" valor={kpis.totalPartidas} color="#3b82f6" />
          <KPICard titulo="Partidas hoy" valor={kpis.partidasHoy} color="#10b981" />
          <KPICard titulo="Tasa de victoria global" valor={`${kpis.tasaVictoriaGlobal}%`} color="#06b6d4" />
          <KPICard titulo="Promedio de bajas" valor={kpis.promedioBasjas} color="#f59e0b" />
        </div>

        {/* Sección niveles y unidades */}
        <SectionLabel text="Niveles y unidades" />
        <div style={styles.grid4}>
          <KPICard titulo="Nivel más jugado" valor={kpis.nivelMasJugado} color="#8b5cf6" />
          <KPICard titulo="Nivel más difícil" valor={kpis.nivelMasDificil} color="#ef4444" />
          <KPICard titulo="Unidad más usada" valor={kpis.unidadMasUsada} color="#8b5cf6" />
          <KPICard titulo="Top jugador por score" valor={kpis.topJugador} color="#f59e0b" small />
        </div>

        {/* Gráficas */}
        <SectionLabel text="Estadísticas visuales" />
        <div style={styles.grid3}>
          <ChartCard titulo="Partidas por nivel">
            <Bar data={barData} options={chartOptions} />
          </ChartCard>
          <ChartCard titulo="Victorias vs derrotas">
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </ChartCard>
          <ChartCard titulo="Uso de unidades">
            <Bar data={unidadesBarData} options={chartOptions} />
          </ChartCard>
        </div>

        <p style={{ textAlign: "center", color: "#334155", fontSize: "12px", marginTop: "2rem" }}>
          S.W.A.T Admin · Universidad Amerike
        </p>
      </div>
    </main>
  );
}

function SectionLabel({ text }) {
  return (
    <p style={{
      fontSize: "11px", fontWeight: "600", textTransform: "uppercase",
      letterSpacing: "0.1em", color: "#475569", margin: "2rem 0 0.75rem",
    }}>
      {text}
    </p>
  );
}

function KPICard({ titulo, valor, color, small }) {
  return (
    <div style={{ ...styles.card, borderLeft: `4px solid ${color}` }}>
      <p style={styles.cardLabel}>{titulo}</p>
      <p style={{ ...styles.cardValue, fontSize: small ? "16px" : "28px" }}>{valor}</p>
    </div>
  );
}

function ChartCard({ titulo, children }) {
  return (
    <div style={styles.card}>
      <p style={styles.cardLabel}>{titulo}</p>
      <div style={{ marginTop: "1rem" }}>{children}</div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#020817",
    padding: "2rem 1.5rem",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  container: { maxWidth: "1100px", margin: "0 auto" },
  header: {
    display: "flex", justifyContent: "space-between",
    alignItems: "flex-start", marginBottom: "0.5rem",
  },
  title: { fontSize: "22px", fontWeight: "600", color: "#f1f5f9", margin: 0 },
  subtitle: { fontSize: "13px", color: "#475569", margin: "4px 0 0" },
  refreshBtn: {
    background: "#1e293b", color: "#94a3b8", border: "1px solid #334155",
    borderRadius: "8px", padding: "8px 16px", fontSize: "13px",
    cursor: "pointer",
  },
  grid4: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "12px",
  },
  grid3: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "12px",
  },
  card: {
    background: "#0f172a",
    border: "1px solid #1e293b",
    borderRadius: "12px",
    padding: "1.25rem 1.5rem",
  },
  cardLabel: {
    fontSize: "11px", fontWeight: "600", textTransform: "uppercase",
    letterSpacing: "0.08em", color: "#475569", margin: "0 0 8px",
  },
  cardValue: {
    fontSize: "28px", fontWeight: "600", color: "#f1f5f9", margin: 0, lineHeight: 1.2,
  },
};