import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Dialog,
  Divider,
  Portal,
  Surface,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { excluirImagem, uploadImagem } from '../services/armazenamentoService';
import { atualizarPerfil } from '../services/authService';
import { listarPets } from '../services/petService';
import { listarVacinasDoUsuario } from '../services/vacinaService';
import { calcularStatusVacina } from '../utils/statusVacina';

const CHAVE_NOTIFICACOES = '@petvida:notificacoes_vacinas';

function obterIniciais(nomeCompleto) {
  if (!nomeCompleto || !nomeCompleto.trim()) return 'PV';
  const partes = nomeCompleto.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function formatarStatusPermissao(status) {
  if (status === 'granted') {
    return { label: 'Permitido', color: '#047857', bg: '#ECFDF5' };
  }
  if (status === 'denied') {
    return { label: 'Negado', color: '#B91C1C', bg: '#FEF2F2' };
  }
  return { label: 'Não solicitado', color: '#B45309', bg: '#FFFBEB' };
}

export default function ProfileScreen() {
  const { user, usuarioDados, logout, resetPassword, refreshUser } = useAuth();

  const [totalPets, setTotalPets] = useState(0);
  const [vacinasEmDia, setVacinasEmDia] = useState(0);

  const [statusCamera, setStatusCamera] = useState('undetermined');
  const [statusGps, setStatusGps] = useState('undetermined');
  const [notificacoesAtivas, setNotificacoesAtivas] = useState(false);

  const [dialogEditarVisivel, setDialogEditarVisivel] = useState(false);
  const [nomeEdicao, setNomeEdicao] = useState('');
  const [fotoEdicao, setFotoEdicao] = useState(null);
  const [fotoAlterada, setFotoAlterada] = useState(false);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroEdicao, setErroEdicao] = useState('');

  const [dialogPermissoesVisivel, setDialogPermissoesVisivel] = useState(false);
  const [dialogLogoutVisivel, setDialogLogoutVisivel] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [enviandoSenha, setEnviandoSenha] = useState(false);
  const [feedbackDialog, setFeedbackDialog] = useState({
    visivel: false,
    titulo: '',
    mensagem: '',
    abrirConfig: false,
  });

  const nomeTutor = usuarioDados?.nome || user?.displayName || 'Tutor';
  const emailTutor = usuarioDados?.email || user?.email || '';
  const fotoTutor = usuarioDados?.fotoUrl || user?.photoURL || null;

  const carregarInformacoes = useCallback(async () => {
    if (!user?.uid) return;

    try {
      const [pets, vacinas, camPerm, gpsPerm, notifPerm, prefSalva] =
        await Promise.all([
          listarPets(user.uid),
          listarVacinasDoUsuario(user.uid),
          ImagePicker.getCameraPermissionsAsync(),
          Location.getForegroundPermissionsAsync(),
          Notifications.getPermissionsAsync(),
          AsyncStorage.getItem(CHAVE_NOTIFICACOES),
        ]);

      setTotalPets(pets.length);
      const emDia = vacinas.filter(
        (v) => calcularStatusVacina(v.dataReforco) === 'EM_DIA'
      ).length;
      setVacinasEmDia(emDia);

      setStatusCamera(camPerm?.status || 'undetermined');
      setStatusGps(gpsPerm?.status || 'undetermined');

      const permitidoNotif = Boolean(notifPerm?.granted);
      if (prefSalva === null) {
        setNotificacoesAtivas(permitidoNotif);
      } else {
        setNotificacoesAtivas(prefSalva === 'true' && permitidoNotif);
      }
    } catch {
      // Mantém os últimos valores conhecidos em caso de erro temporário
    }
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      carregarInformacoes();
    }, [carregarInformacoes])
  );

  const abrirModalEditar = () => {
    setNomeEdicao(nomeTutor);
    setFotoEdicao(fotoTutor);
    setFotoAlterada(false);
    setErroEdicao('');
    setDialogEditarVisivel(true);
  };

  const escolherFotoPerfil = async (origem) => {
    try {
      const permissao =
        origem === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissao.granted) {
        setFeedbackDialog({
          visivel: true,
          titulo: 'Permissão necessária',
          mensagem:
            origem === 'camera'
              ? 'Habilite o acesso á  câmera nas configurações para tirar uma foto de perfil.'
              : 'Habilite o acesso á  galeria nas configurações para escolher uma foto de perfil.',
          abrirConfig: true,
        });
        return;
      }

      const opcoes = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };

      const resultado =
        origem === 'camera'
          ? await ImagePicker.launchCameraAsync(opcoes)
          : await ImagePicker.launchImageLibraryAsync(opcoes);

      if (!resultado.canceled && resultado.assets?.[0]?.uri) {
        setFotoEdicao(resultado.assets[0].uri);
        setFotoAlterada(true);
      }
    } catch {
      setErroEdicao('Não foi possível selecionar a imagem. Tente novamente.');
    }
  };

  const handleSalvarPerfil = async () => {
    setErroEdicao('');
    const nomeLimpo = nomeEdicao.trim();
    if (!nomeLimpo) {
      setErroEdicao('Informe seu nome.');
      return;
    }

    setSalvandoPerfil(true);
    try {
      const fotoAnterior = fotoTutor;
      let fotoFinal = fotoEdicao;
      if (fotoAlterada && fotoEdicao) {
        fotoFinal = await uploadImagem(fotoEdicao, 'perfis');
      }

      await atualizarPerfil({
        nome: nomeLimpo,
        fotoUrl: fotoFinal ?? null,
      });

      if (fotoAlterada && fotoAnterior && fotoAnterior !== fotoFinal) {
        await excluirImagem(fotoAnterior);
      }

      await refreshUser();
      setDialogEditarVisivel(false);
    } catch (error) {
      setErroEdicao(
        error?.message || 'Não foi possível atualizar o perfil.'
      );
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const handleAlterarSenha = async () => {
    if (!emailTutor) return;

    setEnviandoSenha(true);
    try {
      await resetPassword(emailTutor);
      setFeedbackDialog({
        visivel: true,
        titulo: 'E-mail enviado',
        mensagem: `Enviamos um link para redefinição de senha para ${emailTutor}. Verifique sua caixa de entrada e a pasta de spam.`,
        abrirConfig: false,
      });
    } catch (error) {
      setFeedbackDialog({
        visivel: true,
        titulo: 'Não foi possí­vel enviar',
        mensagem:
          error?.message || 'Ocorreu um erro ao solicitar a troca de senha.',
        abrirConfig: false,
      });
    } finally {
      setEnviandoSenha(false);
    }
  };

  const handleToggleNotificacoes = async (valor) => {
    if (!valor) {
      setNotificacoesAtivas(false);
      await AsyncStorage.setItem(CHAVE_NOTIFICACOES, 'false');
      return;
    }

    try {
      const permissaoAtual = await Notifications.getPermissionsAsync();
      let concedida = permissaoAtual.granted;

      if (!concedida) {
        const resposta = await Notifications.requestPermissionsAsync();
        concedida = resposta.granted;
      }

      if (!concedida) {
        setNotificacoesAtivas(false);
        await AsyncStorage.setItem(CHAVE_NOTIFICACOES, 'false');
        setFeedbackDialog({
          visivel: true,
          titulo: 'Notificações desativadas',
          mensagem:
            'A permissão de notificações foi negada. Ative as notificações do PetVida nas configurações do aparelho para receber lembretes de vacinas.',
          abrirConfig: true,
        });
        return;
      }

      setNotificacoesAtivas(true);
      await AsyncStorage.setItem(CHAVE_NOTIFICACOES, 'true');
    } catch {
      setNotificacoesAtivas(false);
    }
  };

  const handleConfirmarLogout = async () => {
    setSaindo(true);
    try {
      await logout();
      setDialogLogoutVisivel(false);
    } finally {
      setSaindo(false);
    }
  };

  const badgeCamera = formatarStatusPermissao(statusCamera);
  const badgeGps = formatarStatusPermissao(statusGps);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="headlineSmall" style={styles.pageTitle}>
          Meu Perfil
        </Text>

        <Surface style={styles.profileCard} elevation={1}>
          {fotoTutor ? (
            <Image source={{ uri: fotoTutor }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text variant="headlineMedium" style={styles.avatarInitials}>
                {obterIniciais(nomeTutor)}
              </Text>
            </View>
          )}

          <Text variant="titleLarge" style={styles.tutorName}>
            {nomeTutor}
          </Text>
          <Text variant="bodyMedium" style={styles.tutorEmail}>
            {emailTutor}
          </Text>

          {user?.emailVerified ? (
            <View style={styles.verifiedBadge}>
              <MaterialCommunityIcons
                name="check-decagram"
                size={16}
                color="#047857"
              />
              <Text variant="labelSmall" style={styles.verifiedText}>
                E-mail verificado
              </Text>
            </View>
          ) : null}

          <Button
            mode="outlined"
            icon="pencil-outline"
            textColor="#0D9488"
            style={styles.editButton}
            onPress={abrirModalEditar}
          >
            Editar perfil
          </Button>
        </Surface>

        <View style={styles.statsRow}>
          <Surface style={styles.statCard} elevation={1}>
            <View style={styles.statIconBox}>
              <MaterialCommunityIcons name="paw" size={22} color="#0D9488" />
            </View>
            <Text variant="headlineSmall" style={styles.statNumber}>
              {totalPets}
            </Text>
            <Text variant="bodySmall" style={styles.statLabel}>
              {totalPets === 1 ? 'Pet ativo' : 'Pets ativos'}
            </Text>
          </Surface>

          <Surface style={styles.statCard} elevation={1}>
            <View style={[styles.statIconBox, styles.statIconGreen]}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={22}
                color="#10B981"
              />
            </View>
            <Text variant="headlineSmall" style={styles.statNumber}>
              {vacinasEmDia}
            </Text>
            <Text variant="bodySmall" style={styles.statLabel}>
              Vacinas em dia
            </Text>
          </Surface>
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Configurações da Conta
        </Text>

        <Surface style={styles.settingsCard} elevation={1}>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => setDialogPermissoesVisivel(true)}
            activeOpacity={0.7}
          >
            <View style={styles.settingIconBox}>
              <MaterialCommunityIcons
                name="shield-lock-outline"
                size={20}
                color="#0D9488"
              />
            </View>
            <View style={styles.settingInfo}>
              <Text variant="titleSmall" style={styles.settingTitle}>
                Permissões do dispositivo
              </Text>
              <Text variant="bodySmall" style={styles.settingSubtitle}>
                Câmera: {badgeCamera.label} • GPS: {badgeGps.label}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={22}
              color="#94A3B8"
            />
          </TouchableOpacity>

          <Divider style={styles.divider} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleAlterarSenha}
            disabled={enviandoSenha}
            activeOpacity={0.7}
          >
            <View style={styles.settingIconBox}>
              <MaterialCommunityIcons
                name="lock-reset"
                size={20}
                color="#0D9488"
              />
            </View>
            <View style={styles.settingInfo}>
              <Text variant="titleSmall" style={styles.settingTitle}>
                Alterar senha
              </Text>
              <Text variant="bodySmall" style={styles.settingSubtitle}>
                {enviandoSenha
                  ? 'Enviando e-mail de redefinição...'
                  : 'Enviar link de redefinição por e-mail'}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={22}
              color="#94A3B8"
            />
          </TouchableOpacity>

          <Divider style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingIconBox}>
              <MaterialCommunityIcons
                name="bell-ring-outline"
                size={20}
                color="#0D9488"
              />
            </View>
            <View style={styles.settingInfo}>
              <Text variant="titleSmall" style={styles.settingTitle}>
                Notificações de Vacinas
              </Text>
              <Text variant="bodySmall" style={styles.settingSubtitle}>
                Lembretes de reforços e cuidados
              </Text>
            </View>
            <Switch
              value={notificacoesAtivas}
              onValueChange={handleToggleNotificacoes}
              color="#0D9488"
            />
          </View>
        </Surface>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={() => setDialogLogoutVisivel(true)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="logout" size={20} color="#DC2626" />
          <Text variant="titleSmall" style={styles.logoutText}>
            Sair da conta (Logout)
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Portal>
        <Dialog
          visible={dialogEditarVisivel}
          onDismiss={() => !salvandoPerfil && setDialogEditarVisivel(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Editar perfil</Dialog.Title>
          <Dialog.Content>
            <View style={styles.modalPhotoContainer}>
              {fotoEdicao ? (
                <Image
                  source={{ uri: fotoEdicao }}
                  style={styles.modalAvatar}
                />
              ) : (
                <View style={styles.modalAvatarPlaceholder}>
                  <Text variant="titleLarge" style={styles.avatarInitials}>
                    {obterIniciais(nomeEdicao || nomeTutor)}
                  </Text>
                </View>
              )}

              <View style={styles.modalPhotoButtons}>
                <Button
                  mode="outlined"
                  compact
                  icon="camera-outline"
                  textColor="#0D9488"
                  style={styles.modalPhotoBtn}
                  onPress={() => escolherFotoPerfil('camera')}
                  disabled={salvandoPerfil}
                >
                  Câmera
                </Button>
                <Button
                  mode="outlined"
                  compact
                  icon="image-outline"
                  textColor="#0D9488"
                  style={styles.modalPhotoBtn}
                  onPress={() => escolherFotoPerfil('galeria')}
                  disabled={salvandoPerfil}
                >
                  Galeria
                </Button>
              </View>
            </View>

            <TextInput
              label="Nome completo"
              value={nomeEdicao}
              onChangeText={(texto) => {
                setNomeEdicao(texto);
                if (erroEdicao) setErroEdicao('');
              }}
              mode="outlined"
              autoCapitalize="words"
              style={styles.modalInput}
              outlineStyle={styles.inputOutline}
              disabled={salvandoPerfil}
            />

            {erroEdicao ? (
              <Text variant="bodySmall" style={styles.modalError}>
                {erroEdicao}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setDialogEditarVisivel(false)}
              disabled={salvandoPerfil}
              textColor="#64748B"
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              onPress={handleSalvarPerfil}
              loading={salvandoPerfil}
              disabled={salvandoPerfil}
              style={styles.dialogPrimaryBtn}
            >
              Salvar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={dialogPermissoesVisivel}
          onDismiss={() => setDialogPermissoesVisivel(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Permissões do dispositivo
          </Dialog.Title>
          <Dialog.Content>
            <View style={styles.permItemRow}>
              <View style={styles.permLeft}>
                <MaterialCommunityIcons
                  name="camera-outline"
                  size={20}
                  color="#334155"
                />
                <Text variant="bodyMedium" style={styles.permLabel}>
                  Câmera
                </Text>
              </View>
              <View
                style={[styles.permBadge, { backgroundColor: badgeCamera.bg }]}
              >
                <Text
                  variant="labelSmall"
                  style={[styles.permBadgeText, { color: badgeCamera.color }]}
                >
                  {badgeCamera.label}
                </Text>
              </View>
            </View>

            <View style={styles.permItemRow}>
              <View style={styles.permLeft}>
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={20}
                  color="#334155"
                />
                <Text variant="bodyMedium" style={styles.permLabel}>
                  Localização (GPS)
                </Text>
              </View>
              <View
                style={[styles.permBadge, { backgroundColor: badgeGps.bg }]}
              >
                <Text
                  variant="labelSmall"
                  style={[styles.permBadgeText, { color: badgeGps.color }]}
                >
                  {badgeGps.label}
                </Text>
              </View>
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => Linking.openSettings()}
              textColor="#0D9488"
            >
              Configurações
            </Button>
            <Button
              mode="contained"
              onPress={() => setDialogPermissoesVisivel(false)}
              style={styles.dialogPrimaryBtn}
            >
              Fechar
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={dialogLogoutVisivel}
          onDismiss={() => !saindo && setDialogLogoutVisivel(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Sair da conta?
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              Você precisará informar seu e-mail e senha novamente para acessar
              seus pets.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setDialogLogoutVisivel(false)}
              disabled={saindo}
              textColor="#64748B"
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              buttonColor="#EF4444"
              onPress={handleConfirmarLogout}
              loading={saindo}
              disabled={saindo}
            >
              Sair
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={feedbackDialog.visivel}
          onDismiss={() =>
            setFeedbackDialog((prev) => ({ ...prev, visivel: false }))
          }
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            {feedbackDialog.titulo}
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              {feedbackDialog.mensagem}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            {feedbackDialog.abrirConfig ? (
              <Button
                onPress={() => {
                  setFeedbackDialog((prev) => ({ ...prev, visivel: false }));
                  Linking.openSettings();
                }}
                textColor="#0D9488"
              >
                Abrir Configurações
              </Button>
            ) : null}
            <Button
              mode="contained"
              onPress={() =>
                setFeedbackDialog((prev) => ({ ...prev, visivel: false }))
              }
              style={styles.dialogPrimaryBtn}
            >
              OK
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
  },
  pageTitle: {
    color: '#0F172A',
    fontWeight: '700',
    marginBottom: 16,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  avatarPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tutorName: {
    color: '#0F172A',
    fontWeight: '700',
  },
  tutorEmail: {
    color: '#64748B',
    marginTop: 2,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 10,
  },
  verifiedText: {
    color: '#047857',
    fontWeight: '700',
  },
  editButton: {
    marginTop: 16,
    borderColor: '#0D9488',
    borderRadius: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
  },
  statIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statIconGreen: {
    backgroundColor: '#ECFDF5',
  },
  statNumber: {
    color: '#0F172A',
    fontWeight: '800',
  },
  statLabel: {
    color: '#64748B',
    marginTop: 2,
  },
  sectionTitle: {
    color: '#0F172A',
    fontWeight: '700',
    marginBottom: 10,
  },
  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  settingIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    color: '#0F172A',
    fontWeight: '600',
  },
  settingSubtitle: {
    color: '#64748B',
    marginTop: 2,
  },
  divider: {
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    paddingVertical: 15,
  },
  logoutText: {
    color: '#DC2626',
    fontWeight: '700',
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
  },
  dialogTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  dialogText: {
    color: '#475569',
    lineHeight: 21,
  },
  dialogPrimaryBtn: {
    borderRadius: 10,
  },
  modalPhotoContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  modalAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E2E8F0',
    marginBottom: 10,
  },
  modalAvatarPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPhotoButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  modalPhotoBtn: {
    borderColor: '#0D9488',
    borderRadius: 10,
  },
  modalInput: {
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  modalError: {
    color: '#EF4444',
    marginTop: 8,
  },
  permItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  permLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permLabel: {
    color: '#0F172A',
    fontWeight: '500',
  },
  permBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  permBadgeText: {
    fontWeight: '700',
  },
});
