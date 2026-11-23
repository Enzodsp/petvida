import {
  differenceInCalendarDays,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns';
import type { StatusVacina } from '../models/Vacina';

export function converterParaData(
  valor?: Date | string | { toDate?: () => Date } | null
): Date | null {
  if (!valor) {
    return null;
  }

  if (valor instanceof Date) {
    return isValid(valor) ? valor : null;
  }

  if (typeof valor === 'string') {
    const dataIso = parseISO(valor);
    if (isValid(dataIso)) {
      return dataIso;
    }
    const dataFallback = new Date(valor);
    return isValid(dataFallback) ? dataFallback : null;
  }

  if (typeof valor === 'object' && typeof valor.toDate === 'function') {
    const dataTimestamp = valor.toDate();
    return isValid(dataTimestamp) ? dataTimestamp : null;
  }

  return null;
}

export function calcularStatusVacina(
  dataReforco?: Date | string | null
): StatusVacina {
  if (!dataReforco) {
    return 'EM_DIA';
  }

  const dataConvertida = converterParaData(dataReforco);
  if (!dataConvertida) {
    return 'EM_DIA';
  }

  const hoje = startOfDay(new Date());
  const dataAlvo = startOfDay(dataConvertida);
  const diasRestantes = differenceInCalendarDays(dataAlvo, hoje);

  if (diasRestantes < 0) {
    return 'ATRASADA';
  }

  if (diasRestantes <= 15) {
    return 'PROXIMA';
  }

  return 'EM_DIA';
}
