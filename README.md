# PetVida

Aplicativo móvel desenvolvido em **React Native (Expo)** para gerenciamento da saúde, carteira de vacinação, rotina de cuidados e localização de clínicas veterinárias e pet shops próximos.

## Principais Funcionalidades

- **Autenticação segura com Firebase Auth**: cadastro com verificação obrigatória de e-mail, login com persistência via `AsyncStorage`, recuperação de senha e edição de perfil do tutor.
- **Gestão completa de Pets (Firestore)**: cadastro, edição, visualização detalhada e exclusão em cascata (removendo vacinas, cuidados e imagens locais vinculadas).
- **Carteira de Vacinação inteligente**: cálculo automático do status vacinal (`EM_DIA`, `PROXIMA` até 15 dias e `ATRASADA`), validação de datas de reforço e anexo de foto do comprovante/carteirinha via câmera ou galeria.
- **Rotina de Cuidados**: controle de vermífugos, medicamentos, banhos e consultas com marcação de conclusão e feedback tátil (`expo-haptics`).
- **Mapa com Geolocalização**: localização em tempo real via GPS (`expo-location`), mapa interativo (`react-native-maps`), busca de clínicas veterinárias e pet shops próximos (OpenStreetMap Overpass/Nominatim + geocodificação), cálculo de distância e abertura de rotas no Google Maps / Apple Maps.
- **Armazenamento local permanente de mídia**: fotos de pets, perfil e comprovantes salvos localmente no dispositivo via `expo-file-system`.

## Tecnologias Utilizadas

- **Expo SDK 58** & **React Native**
- **Expo Router** (navegação baseada em arquivos)
- **React Native Paper** (interface Material Design 3)
- **Firebase** (`Authentication` e `Cloud Firestore`)
- **Expo Location**, **React Native Maps**, **Expo Image Picker**, **Expo File System**, **Expo Notifications** e **Expo Haptics**
- **date-fns** (cálculo de idades e status vacinal)

## Estrutura de Pastas

```text
petvida/
├── app/                          # Rotas e layouts do Expo Router
│   ├── _layout.jsx               # Layout raiz (PaperProvider, AuthProvider e proteção de rotas)
│   ├── (auth)/                   # Rotas de login e cadastro
│   ├── (tabs)/                   # Abas inferiores (Início, Mapa e Perfil)
│   └── pet/                      # Detalhes do pet e formulários (pet, vacina e cuidado)
├── src/
│   ├── components/               # Componentes reutilizáveis (CartaoPet, SeloStatus, EstadoCarregamento, EstadoVazio, EstadoErro)
│   ├── config/                   # Configuração do Firebase, credenciais e tema do Paper
│   ├── contexts/                 # AuthContext (estado global de autenticação)
│   ├── converters/               # firebaseConverter genérico para o Firestore
│   ├── models/                   # Classes de domínio (BaseModel, Usuario, Pet, Vacina, Cuidado)
│   ├── screens/                  # Telas do aplicativo
│   ├── services/                 # Serviços Firestore e armazenamento local (.js)
│   └── utils/                    # Funções auxiliares (statusVacina)
├── app.json                      # Configurações nativas, plugins e permissões
└── eas.json                      # Perfis de build (APK via EAS Build)
```

## Configuração do Firebase

As credenciais reais do Firebase ficam isoladas em `src/config/firebase-credentials.ts` (ignorado pelo Git).

1. Copie o arquivo de exemplo:
   ```bash
   cp src/config/firebase-credentials.example.ts src/config/firebase-credentials.ts
   ```
   *(No Windows PowerShell: `Copy-Item src\config\firebase-credentials.example.ts src\config\firebase-credentials.ts`)*

2. Abra `src/config/firebase-credentials.ts` e preencha `firebaseConfig` com as chaves do seu projeto no **Firebase Console** (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

3. No Firebase Console, ative:
   - **Authentication** (provedor E-mail/Senha)
   - **Cloud Firestore**

## Executando o Projeto Localmente

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Inicie o servidor de desenvolvimento do Expo:
   ```bash
   npx expo start
   ```

3. Abra o aplicativo no celular usando o **Expo Go** (escaneando o QR Code) ou em um emulador Android/iOS.

## Gerando o APK com EAS Build

Para gerar o arquivo `.apk` de entrega usando o perfil `preview` configurado em `eas.json`:

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
