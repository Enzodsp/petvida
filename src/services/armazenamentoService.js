import { Directory, File, Paths } from 'expo-file-system';

const PASTA_RAIZ_MIDIA = 'petvida_media';

function extrairExtensao(uri) {
  const semQuery = uri.split('?')[0] ?? '';
  const ultimoPonto = semQuery.lastIndexOf('.');
  if (ultimoPonto === -1) {
    return '.jpg';
  }
  const extensao = semQuery.slice(ultimoPonto).toLowerCase();
  return /^\.[a-z0-9]{2,5}$/.test(extensao) ? extensao : '.jpg';
}

function obterDiretorioDestino(pasta) {
  const diretorio = pasta
    ? new Directory(Paths.document, PASTA_RAIZ_MIDIA, pasta)
    : new Directory(Paths.document, PASTA_RAIZ_MIDIA);

  if (!diretorio.exists) {
    diretorio.create({ intermediates: true, idempotent: true });
  }

  return diretorio;
}

export async function salvarImagemLocal(uriTemporaria, pasta = 'pets') {
  if (!uriTemporaria || !uriTemporaria.trim()) {
    throw new Error('Nenhuma imagem foi informada para salvamento.');
  }

  try {
    const diretorioDestino = obterDiretorioDestino(pasta);
    const extensao = extrairExtensao(uriTemporaria);
    const nomeArquivo = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${extensao}`;

    const arquivoOrigem = new File(uriTemporaria);
    const arquivoDestino = new File(diretorioDestino, nomeArquivo);

    await arquivoOrigem.copy(arquivoDestino);

    return arquivoDestino.uri;
  } catch (error) {
    console.error('Erro ao salvar imagem localmente:', error);
    throw new Error(
      'Não foi possível salvar a imagem no dispositivo. Tente novamente.'
    );
  }
}

export async function excluirImagemLocal(uri) {
  if (!uri || !uri.trim() || !uri.startsWith('file://')) {
    return;
  }

  try {
    const arquivo = new File(uri);
    if (arquivo.exists) {
      arquivo.delete();
    }
  } catch {
    // Ignora silenciosamente caso o arquivo já não exista ou não possa ser removido
  }
}
