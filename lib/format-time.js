// Horários exibidos no site são sempre America/Sao_Paulo, independente do
// fuso do aparelho do visitante ou do servidor (EC2 roda em UTC). Sem
// timeZone explícito, um timestamp UTC 00:48Z aparecia como 00:48 (dia
// virado) em vez de 21:48 do dia anterior em Brasília.
export const RADAR_TIME_ZONE = 'America/Sao_Paulo';

export function formatSyncTimestamp(iso) {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('pt-BR', {
    timeZone: RADAR_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
}

export function formatRelativeTime(iso, now = Date.now()) {
  if (!iso) return 'Recente';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recente';
  const diffMs = now - parsed.getTime();
  if (diffMs < 60_000) return 'agora';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return parsed.toLocaleDateString('pt-BR', { timeZone: RADAR_TIME_ZONE });
}
