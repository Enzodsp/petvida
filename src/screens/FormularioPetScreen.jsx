import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Chip,
  Dialog,
  Icon,
  IconButton,
  Portal,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingState from '../components/EstadoCarregamento';
import { useAuth } from '../contexts/AuthContext';
import { salvarImagemLocal } from '../services/armazenamentoService';
import {
  atualizarPet,
  buscarPetPorId,
  criarPet,
} from '../services/petService';
import { converterParaData } from '../utils/statusVacina';

const ESPECIES_OPCOES = ['Cachorro', 'Gato', 'Outro'];
const SEXO_OPCOES = ['Macho', 'Fémea'];

export default function PetFormScreen() {
  const router = useRouter();
  const { petId } = useLocalSearchParams();
  const idEdicao = Array.isArray(petId) ? petId[0] : petId;
  const modoEdicao = Boolean(idEdicao);
  const { user } = useAuth();

  const [carregandoInicial, setCarregandoInicial] = useState(modoEdicao);
  const [nome, setNome] = useState('');
  const [especie, setEspecie] = useState('Cachorro');
  const [especieOutro, setEspecieOutro] = useState('');
  const [raca, setRaca] = useState('');
  const [dataNascimento, setDataNascimento] = useState(new Date());
  const [mostrarDatePicker, setMostrarDatePicker] = useState(false);
  const [peso, setPeso] = useState('');
  const [sexo, setSexo] = useState('');
  const [fotoUri, setFotoUri] = useState(null);
  const [fotoFoiAlterada, setFotoFoiAlterada] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [avisoPermissao, setAvisoPermissao] = useState('');

  useEffect(() => {
    if (!modoEdicao || !idEdicao || !user?.uid) return;

    let ativo = true;
    (async () => {
      try {
        const pet = await buscarPetPorId(idEdicao, user.uid);
        if (!ativo) return;

        if (!pet) {
          setErro('Pet não encontrado.');
          return;
        }

        setNome(pet.nome || '');
        if (pet.especie === 'Cachorro' || pet.especie === 'Gato') {
          setEspecie(pet.especie);
          setEspecieOutro('');
        } else if (pet.especie) {
          setEspecie('Outro');
          setEspecieOutro(pet.especie);
        }
        setRaca(pet.raca || '');
        setDataNascimento(converterParaData(pet.dataNascimento) ?? new Date());
        setPeso(pet.peso > 0 ? String(pet.peso).replace('.', ',') : '');
        setSexo(pet.sexo || '');
        setFotoUri(pet.fotoUrl || null);
        setFotoFoiAlterada(false);
      } catch (error) {
        if (ativo) {
          setErro(error?.message || 'Não foi possível carregar os dados do pet.');
        }
      } finally {
        if (ativo) setCarregandoInicial(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [modoEdicao, idEdicao, user?.uid]);

  const selecionarFotoCamera = async () => {
    try {
      const permissao = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissao.granted) {
        setAvisoPermissao(
          'A permissão da câmera foi negada. Para tirar uma foto do seu pet, habilite o acesso á câmera nas configurações do aparelho.'
        );
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!resultado.canceled && resultado.assets?.[0]?.uri) {
        setFotoUri(resultado.assets[0].uri);
        setFotoFoiAlterada(true);
      }
    } catch {
      setAvisoPermissao(
        'Não foi possí­vel abrir a câmera neste dispositivo. Tente selecionar uma foto da galeria.'
      );
    }
  };

  const selecionarFotoGaleria = async () => {
    try {
      const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissao.granted) {
        setAvisoPermissao(
          'A permissão para acessar a galeria foi negada. Habilite o acesso nas configurações do aparelho para escolher uma foto.'
        );
        return;
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!resultado.canceled && resultado.assets?.[0]?.uri) {
        setFotoUri(resultado.assets[0].uri);
        setFotoFoiAlterada(true);
      }
    } catch {
      setAvisoPermissao(
        'Não foi possível abrir a galeria de imagens. Tente novamente.'
      );
    }
  };

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setMostrarDatePicker(false);
    }
    if (event?.type === 'dismissed') {
      setMostrarDatePicker(false);
      return;
    }
    if (selectedDate) {
      setDataNascimento(selectedDate);
    }
  };

  const handleSalvar = async () => {
    setErro('');

    const nomeLimpo = nome.trim();
    const especieFinal =
      especie === 'Outro' ? especieOutro.trim() || 'Outro' : especie;

    if (!nomeLimpo) {
      setErro('Informe o nome do pet.');
      return;
    }

    if (!especieFinal) {
      setErro('Selecione a espécie do pet.');
      return;
    }

    let pesoNumero = 0;
    if (peso.trim()) {
      pesoNumero = Number(peso.trim().replace(',', '.'));
      if (Number.isNaN(pesoNumero) || pesoNumero < 0) {
        setErro('Informe um peso válido em quilogramas.');
        return;
      }
    }

    setSalvando(true);
    try {
      let fotoFinal = fotoUri;
      if (fotoFoiAlterada && fotoUri) {
        fotoFinal = await salvarImagemLocal(fotoUri, 'pets');
      }

      const payload = {
        nome: nomeLimpo,
        especie: especieFinal,
        raca: raca.trim(),
        dataNascimento,
        peso: pesoNumero,
        sexo: sexo.trim(),
        fotoUrl: fotoFinal ?? null,
      };

      if (modoEdicao && idEdicao) {
        await atualizarPet(idEdicao, payload, user?.uid);
      } else {
        await criarPet(payload, user?.uid);
      }

      router.back();
    } catch (error) {
      setErro(
        error?.message || 'Não foi possível salvar os dados do pet. Tente novamente.'
      );
    } finally {
      setSalvando(false);
    }
  };

  if (carregandoInicial) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingState message="Carregando dados do pet..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor="#0F172A"
          onPress={() => router.back()}
          disabled={salvando}
        />
        <Text variant="titleLarge" style={styles.topBarTitle}>
          {modoEdicao ? 'Editar Pet' : 'Novo Pet'}
        </Text>
        <View style={styles.topBarSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Surface style={styles.photoCard} elevation={1}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.photoPreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <MaterialCommunityIcons
                  name="camera-plus-outline"
                  size={36}
                  color="#0D9488"
                />
              </View>
            )}

            <Text variant="titleSmall" style={styles.photoTitle}>
              Foto do pet
            </Text>

            <View style={styles.photoButtons}>
              <Button
                mode="outlined"
                icon="camera-outline"
                onPress={selecionarFotoCamera}
                textColor="#0D9488"
                style={styles.photoButton}
                disabled={salvando}
              >
                Câmera
              </Button>
              <Button
                mode="outlined"
                icon="image-outline"
                onPress={selecionarFotoGaleria}
                textColor="#0D9488"
                style={styles.photoButton}
                disabled={salvando}
              >
                Galeria
              </Button>
            </View>

            {fotoUri ? (
              <Button
                mode="text"
                compact
                textColor="#EF4444"
                onPress={() => {
                  setFotoUri(null);
                  setFotoFoiAlterada(true);
                }}
                disabled={salvando}
              >
                Remover foto
              </Button>
            ) : null}
          </Surface>

          <Surface style={styles.formCard} elevation={1}>
            <TextInput
              label="Nome do pet *"
              value={nome}
              onChangeText={(texto) => {
                setNome(texto);
                if (erro) setErro('');
              }}
              mode="outlined"
              autoCapitalize="words"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Espécie *
            </Text>
            <View style={styles.chipsRow}>
              {ESPECIES_OPCOES.map((opcao) => {
                const selecionado = especie === opcao;
                return (
                  <Chip
                    key={opcao}
                    selected={selecionado}
                    onPress={() => setEspecie(opcao)}
                    style={[styles.chip, selecionado && styles.chipSelected]}
                    textStyle={selecionado ? styles.chipTextSelected : undefined}
                    selectedColor="#0D9488"
                  >
                    {opcao}
                  </Chip>
                );
              })}
            </View>

            {especie === 'Outro' ? (
              <TextInput
                label="Qual espécie?"
                value={especieOutro}
                onChangeText={setEspecieOutro}
                mode="outlined"
                placeholder="Ex.: Coelho, Ave, Hamster"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                disabled={salvando}
              />
            ) : null}

            <TextInput
              label="Raça"
              value={raca}
              onChangeText={setRaca}
              mode="outlined"
              placeholder="Ex.: SRD, Golden Retriever, Siamês"
              autoCapitalize="words"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Data de nascimento
            </Text>
            <TouchableOpacity
              onPress={() => setMostrarDatePicker(true)}
              style={styles.dateButton}
              disabled={salvando}
            >
              <MaterialCommunityIcons
                name="calendar-outline"
                size={20}
                color="#0D9488"
              />
              <Text variant="bodyLarge" style={styles.dateButtonText}>
                {format(dataNascimento, 'dd/MM/yyyy')}
              </Text>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>

            {mostrarDatePicker ? (
              <View style={styles.datePickerWrapper}>
                <DateTimePicker
                  value={dataNascimento}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  maximumDate={new Date()}
                  onChange={handleDateChange}
                />
                {Platform.OS === 'ios' ? (
                  <Button
                    mode="text"
                    onPress={() => setMostrarDatePicker(false)}
                    textColor="#0D9488"
                  >
                    Confirmar data
                  </Button>
                ) : null}
              </View>
            ) : null}

            <TextInput
              label="Peso (kg)"
              value={peso}
              onChangeText={setPeso}
              mode="outlined"
              keyboardType="decimal-pad"
              placeholder="Ex.: 8,5"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={salvando}
            />

            <Text variant="labelLarge" style={styles.fieldLabel}>
              Sexo
            </Text>
            <View style={styles.chipsRow}>
              {SEXO_OPCOES.map((opcao) => {
                const selecionado = sexo === opcao;
                return (
                  <Chip
                    key={opcao}
                    selected={selecionado}
                    onPress={() => setSexo(selecionado ? '' : opcao)}
                    style={[styles.chip, selecionado && styles.chipSelected]}
                    textStyle={selecionado ? styles.chipTextSelected : undefined}
                    selectedColor="#0D9488"
                  >
                    {opcao}
                  </Chip>
                );
              })}
            </View>

            {erro ? (
              <View style={styles.errorBox}>
                <Icon source="alert-circle-outline" size={18} color="#EF4444" />
                <Text variant="bodySmall" style={styles.errorText}>
                  {erro}
                </Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              onPress={handleSalvar}
              loading={salvando}
              disabled={salvando}
              style={styles.submitButton}
              contentStyle={styles.submitButtonContent}
              labelStyle={styles.submitButtonLabel}
            >
              {modoEdicao ? 'Salvar alterações' : 'Cadastrar pet'}
            </Button>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={Boolean(avisoPermissao)}
          onDismiss={() => setAvisoPermissao('')}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>
            Permissão necessária
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              {avisoPermissao}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              mode="contained"
              onPress={() => setAvisoPermissao('')}
              style={styles.dialogButton}
            >
              Entendi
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
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topBarTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  topBarSpacer: {
    width: 48,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  photoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  photoPreview: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  photoPlaceholder: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  photoTitle: {
    color: '#0F172A',
    fontWeight: '600',
    marginBottom: 12,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  photoButton: {
    borderColor: '#0D9488',
    borderRadius: 12,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  input: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  inputOutline: {
    borderRadius: 12,
  },
  fieldLabel: {
    color: '#334155',
    marginBottom: 8,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
  },
  chipSelected: {
    backgroundColor: '#CCFBF1',
  },
  chipTextSelected: {
    color: '#0F766E',
    fontWeight: '700',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  dateButtonText: {
    flex: 1,
    color: '#0F172A',
  },
  datePickerWrapper: {
    marginBottom: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#B91C1C',
    flex: 1,
  },
  submitButton: {
    borderRadius: 12,
    marginTop: 6,
    backgroundColor: '#0D9488',
  },
  submitButtonContent: {
    height: 50,
  },
  submitButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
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
  dialogButton: {
    borderRadius: 10,
  },
});
