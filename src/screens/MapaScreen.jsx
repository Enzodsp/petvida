import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, TouchableOpacity, View, } from 'react-native';
import { ActivityIndicator, Button, IconButton, Searchbar, Surface, Text, } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import LoadingState from '../components/EstadoCarregamento';

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatarDistancia(km) {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1).replace('.', ',')} km`;
}

async function buscarViaOverpass(latitude, longitude, endpoint) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const overpassQuery = `
      [out:json][timeout:10];
      (
        nwr["amenity"="veterinary"](around:10000,${latitude},${longitude});
        nwr["healthcare"="veterinary"](around:10000,${latitude},${longitude});
        nwr["shop"="pet"](around:10000,${latitude},${longitude});
        nwr["shop"="pet_grooming"](around:10000,${latitude},${longitude});
        nwr["name"~"veterin|pet ?shop|cl[ií]nica.*vet|hospital.*vet|ra[cç][oõ]es",i](around:10000,${latitude},${longitude});
      );
      out center 50;
    `;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'PetVidaApp/1.0',
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: controller.signal,
    });

    if (!response.ok) return [];

    const json = await response.json();
    const elementos = Array.isArray(json?.elements) ? json.elements : [];

    return elementos
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        if (typeof lat !== 'number' || typeof lon !== 'number') return null;

        const tags = el.tags || {};
        const nomeOriginal = tags.name || '';
        const ehVet =
          tags.amenity === 'veterinaria' ||
          tags.healthcare === 'veterinaria' ||
          /veterinaria|cl­ínica|hospital/i.test(nomeOriginal);
        const nome =
          nomeOriginal || (ehVet ? 'Cl­ínica Veterinária' : 'Pet Shop');

        const partesEndereco = [
          tags['addr:street'],
          tags['addr:housenumber'],
          tags['addr:suburb'] || tags['addr:neighbourhood'],
        ].filter(Boolean);

        return {
          id: `osm-${el.type}-${el.id}`,
          nome,
          tipo: ehVet ? 'Clínica Veterinária' : 'Pet Shop',
          status: tags.opening_hours
            ? tags.opening_hours === '24/7'
              ? 'Aberto 24h'
              : tags.opening_hours
            : 'Consulte horário',
          endereco:
            partesEndereco.length > 0
              ? partesEndereco.join(', ')
              : 'Endereço disponível na rota',
          latitude: lat,
          longitude: lon,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function buscarViaNominatim(latitude, longitude) {
  const delta = 0.09; // ~10 km
  const viewbox = `${longitude - delta},${latitude + delta},${longitude + delta},${latitude - delta}`;

  const consultas = [
    { termo: 'veterinaria', tipo: 'Clínica Veterinária' },
    { termo: 'clinica veterinaria', tipo: 'Clínica Veterinária' },
    { termo: 'pet shop', tipo: 'Pet Shop' },
  ];

  const resultados = await Promise.all(
    consultas.map(async ({ termo, tipo }) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          termo
        )}&viewbox=${viewbox}&bounded=1&limit=15&addressdetails=1`;

        const response = await fetch(url, {
          headers: {
            'User-Agent': 'PetVidaApp/1.0 (contato@petvida.app)',
            Accept: 'application/json',
          },
          signal: controller.signal,
        });

        if (!response.ok) return [];
        const lista = await response.json();
        if (!Array.isArray(lista)) return [];

        return lista
          .map((item) => {
            const lat = Number(item.lat);
            const lon = Number(item.lon);
            if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

            const addr = item.address || {};
            const partesEndereco = [
              addr.road,
              addr.house_number,
              addr.suburb || addr.neighbourhood || addr.city_district,
            ].filter(Boolean);

            const nome =
              item.name ||
              (item.display_name ? item.display_name.split(',')[0] : tipo);

            return {
              id: `nom-${item.place_id}`,
              nome,
              tipo,
              status: 'Consulte horário',
              endereco:
                partesEndereco.length > 0
                  ? partesEndereco.join(', ')
                  : item.display_name || 'Endereço disponível na rota',
              latitude: lat,
              longitude: lon,
            };
          })
          .filter(Boolean);
      } catch {
        return [];
      } finally {
        clearTimeout(timeoutId);
      }
    })
  );

  const combinados = resultados.flat();
  const vistos = new Set();
  return combinados.filter((item) => {
    const chave = `${item.nome.toLowerCase()}-${item.latitude.toFixed(4)}-${item.longitude.toFixed(4)}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

const CLINICAS_LOCAIS_PALMAS_PR = [
  {
    id: 'palmas-animale',
    nome: 'Animale Clínica Veterinária',
    tipo: 'Clínica Veterinária',
    status: 'Atendimento 24h',
    endereco: 'Av. Clevelândia, 1226 - Centro, Palmas - PR',
    latitude: -26.4841,
    longitude: -51.9906,
  },
  {
    id: 'palmas-sobre-patas',
    nome: 'Clínica Veterinária Sobre Patas',
    tipo: 'Clínica Veterinária',
    status: 'Consulte horário',
    endereco: 'Rua Expedicionário Palmense, 716 - Cascatinha, Palmas - PR',
    latitude: -26.4882,
    longitude: -51.9845,
  },
  {
    id: 'palmas-pet-stop',
    nome: 'Pet Stop Clínica Veterinária',
    tipo: 'Clínica Veterinária',
    status: 'Consulte horário',
    endereco: 'Av. Barão do Rio Branco - Centro, Palmas - PR',
    latitude: -26.4825,
    longitude: -51.9894,
  },
  {
    id: 'palmas-casa-animal',
    nome: 'Casa Animal Estética e Pet Shop',
    tipo: 'Pet Shop',
    status: 'Consulte horário',
    endereco: 'Rua Sete de Setembro, 1488 - Centro, Palmas - PR',
    latitude: -26.4819,
    longitude: -51.9918,
  },
  {
    id: 'palmas-agroveter',
    nome: 'Agroveter Clínica e Agropecuária',
    tipo: 'Clínica Veterinária',
    status: 'Consulte horário',
    endereco: 'Av. Gov. Pedro V. P. de Souza, 1787 - Lagoão, Palmas - PR',
    latitude: -26.4765,
    longitude: -51.9942,
  },
];

async function buscarClinicasProximas(latitude, longitude) {
  const [viaOverpass, viaNominatim] = await Promise.all([
    buscarViaOverpass(
      latitude,
      longitude,
      'https://overpass-api.de/api/interpreter'
    ).then((res) =>
      res.length > 0
        ? res
        : buscarViaOverpass(
          latitude,
          longitude,
          'https://overpass.kumi.systems/api/interpreter'
        )
    ),
    buscarViaNominatim(latitude, longitude),
  ]);

  const clinicasLocaisProximas = await Promise.all(
    CLINICAS_LOCAIS_PALMAS_PR.filter(
      (item) =>
        calcularDistanciaKm(latitude, longitude, item.latitude, item.longitude) <=
        30
    ).map(async (item) => {
      try {
        const geo = await Location.geocodeAsync(item.endereco);
        if (geo && geo.length > 0) {
          return {
            ...item,
            latitude: geo[0].latitude,
            longitude: geo[0].longitude,
          };
        }
      } catch {
        // Mantém a coordenada padrão caso o geocoder do dispositivo falhe
      }
      return item;
    })
  );

  const combinados = [
    ...clinicasLocaisProximas,
    ...viaOverpass,
    ...viaNominatim,
  ];
  const vistos = new Set();

  return combinados.filter((item) => {
    const chave = `${item.nome.trim().toLowerCase()}-${item.latitude.toFixed(3)}-${item.longitude.toFixed(3)}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

export default function MapScreen() {
  const mapRef = useRef(null);

  const [permissaoNegada, setPermissaoNegada] = useState(false);
  const [carregandoMapa, setCarregandoMapa] = useState(true);
  const [buscandoClinicas, setBuscandoClinicas] = useState(false);
  const [erroGps, setErroGps] = useState('');

  const [localizacao, setLocalizacao] = useState(null);
  const [clinicas, setClinicas] = useState([]);
  const [busca, setBusca] = useState('');
  const [clinicaSelecionada, setClinicaSelecionada] = useState(null);

  const inicializarLocalizacao = useCallback(async () => {
    setCarregandoMapa(true);
    setPermissaoNegada(false);
    setErroGps('');

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        setPermissaoNegada(true);
        setCarregandoMapa(false);
        return;
      }

      let pos = await Location.getLastKnownPositionAsync({});
      if (!pos) {
        pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }

      const coords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setLocalizacao(coords);
      setCarregandoMapa(false);

      setBuscandoClinicas(true);
      const lista = await buscarClinicasProximas(
        coords.latitude,
        coords.longitude
      );
      setClinicas(lista);
    } catch {
      setErroGps(
        'Não foi possí­vel obter sua localização atual. Verifique se o GPS do aparelho está ativado.'
      );
      setCarregandoMapa(false);
    } finally {
      setBuscandoClinicas(false);
    }
  }, []);

  useEffect(() => {
    inicializarLocalizacao();
  }, [inicializarLocalizacao]);

  const clinicasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return clinicas
      .map((item) => ({
        ...item,
        distanciaKm: localizacao
          ? calcularDistanciaKm(
            localizacao.latitude,
            localizacao.longitude,
            item.latitude,
            item.longitude
          )
          : 0,
      }))
      .filter((item) => {
        if (!termo) return true;
        return (
          item.nome.toLowerCase().includes(termo) ||
          item.tipo.toLowerCase().includes(termo) ||
          item.endereco.toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => a.distanciaKm - b.distanciaKm);
  }, [clinicas, busca, localizacao]);

  const [mapaPronto, setMapaPronto] = useState(false);

  const htmlMapa = useMemo(() => {
    if (!localizacao) return '';
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #F8FAFC; }
    .leaflet-control-attribution { font-size: 9px !important; opacity: 0.7; }
    .user-dot {
      width: 16px; height: 16px; background: #2563EB; border: 3px solid #FFFFFF;
      border-radius: 50%; box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.25);
    }
    .pin-marker {
      width: 28px; height: 28px; border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg); border: 2.5px solid #FFFFFF;
      box-shadow: 0 3px 8px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
    }
    .pin-dot {
      width: 9px; height: 9px; background: #FFFFFF; border-radius: 50%;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false }).setView([${localizacao.latitude}, ${localizacao.longitude}], 15);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri'
    }).addTo(map);

    var userIcon = L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
    L.marker([${localizacao.latitude}, ${localizacao.longitude}], { icon: userIcon, interactive: false }).addTo(map);

    var markersLayer = L.layerGroup().addTo(map);

    map.on('click', function() {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'CLEAR_SELECTION' }));
      }
    });

    window.updateMarkers = function(list) {
      markersLayer.clearLayers();
      list.forEach(function(item) {
        var color = item.tipo === 'Clínica Veterinária' ? '#0D9488' : '#F59E0B';
        var icon = L.divIcon({
          className: '',
          html: '<div class="pin-marker" style="background:' + color + ';"><div class="pin-dot"></div></div>',
          iconSize: [28, 28],
          iconAnchor: [14, 28]
        });
        var m = L.marker([item.latitude, item.longitude], { icon: icon }).addTo(markersLayer);
        m.on('click', function(e) {
          L.DomEvent.stopPropagation(e);
          map.flyTo([item.latitude, item.longitude], 16, { duration: 0.45 });
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SELECT_CLINIC', id: item.id }));
          }
        });
      });
    };

    window.centerMap = function(lat, lng, zoom) {
      map.flyTo([lat, lng], zoom || 15, { duration: 0.5 });
    };

    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_READY' }));
    }
  </script>
</body>
</html>`;
  }, [localizacao]);

  useEffect(() => {
    if (!mapaPronto || !mapRef.current) return;
    const dadosSeguros = JSON.stringify(
      clinicasFiltradas.map((c) => ({
        id: c.id,
        nome: c.nome,
        tipo: c.tipo,
        latitude: c.latitude,
        longitude: c.longitude,
      }))
    );
    mapRef.current.injectJavaScript(
      `window.updateMarkers && window.updateMarkers(${dadosSeguros}); true;`
    );
  }, [clinicasFiltradas, mapaPronto]);

  const handleWebViewMessage = (event) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (payload.type === 'MAP_READY') {
        setMapaPronto(true);
      } else if (payload.type === 'CLEAR_SELECTION') {
        setClinicaSelecionada(null);
      } else if (payload.type === 'SELECT_CLINIC') {
        const encontrada = clinicasFiltradas.find((c) => c.id === payload.id);
        if (encontrada) {
          setClinicaSelecionada(encontrada);
        }
      }
    } catch {
      // Ignora mensagens inválidas
    }
  };

  const handleCentralizarGps = () => {
    if (!localizacao || !mapRef.current) return;
    mapRef.current.injectJavaScript(
      `window.centerMap && window.centerMap(${localizacao.latitude}, ${localizacao.longitude}, 15); true;`
    );
  };

  const handleVerRota = async (clinica) => {
    if (!clinica) return;
    const { latitude, longitude, nome, endereco } = clinica;
    const destinoBusca = encodeURIComponent(
      endereco && endereco !== 'Endereço disponível na rota'
        ? `${nome}, ${endereco}`
        : `${latitude},${longitude}`
    );

    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${latitude},${longitude}&q=${encodeURIComponent(nome)}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destinoBusca}`;

    try {
      await Linking.openURL(url);
    } catch {
      const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${destinoBusca}`;
      await Linking.openURL(fallbackUrl);
    }
  };

  const handleVerMaisNoGoogleMaps = async () => {
    if (!localizacao) return;
    const query = encodeURIComponent(
      busca.trim() || 'clínica veterinária pet shop'
    );
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?q=${query}&sll=${localizacao.latitude},${localizacao.longitude}`
        : `https://www.google.com/maps/search/${query}/@${localizacao.latitude},${localizacao.longitude},14z`;

    try {
      await Linking.openURL(url);
    } catch {
      await Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${query}`
      );
    }
  };

  if (carregandoMapa) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <LoadingState message="Obtendo sua localização pelo GPS..." />
      </SafeAreaView>
    );
  }

  if (permissaoNegada) {
    return (
      <SafeAreaView style={styles.permissionContainer} edges={['top']}>
        <Surface style={styles.permissionCard} elevation={2}>
          <View style={styles.permissionIconCircle}>
            <MaterialCommunityIcons
              name="map-marker-off-outline"
              size={44}
              color="#0D9488"
            />
          </View>
          <Text variant="titleLarge" style={styles.permissionTitle}>
            Permissão de localização
          </Text>
          <Text variant="bodyMedium" style={styles.permissionDescription}>
            Para mostrar clínicas veterinárias e pet shops próximos a você no
            mapa, o PetVida precisa acessar sua localização em primeiro plano.
          </Text>
          <Button
            mode="contained"
            icon="refresh"
            onPress={inicializarLocalizacao}
            style={styles.permissionPrimaryBtn}
            contentStyle={styles.permissionBtnContent}
          >
            Tentar novamente
          </Button>
          <Button
            mode="outlined"
            icon="cog-outline"
            textColor="#0D9488"
            onPress={() => Linking.openSettings()}
            style={styles.permissionSecondaryBtn}
            contentStyle={styles.permissionBtnContent}
          >
            Abrir configurações
          </Button>
        </Surface>
      </SafeAreaView>
    );
  }

  if (erroGps || !localizacao) {
    return (
      <SafeAreaView style={styles.permissionContainer} edges={['top']}>
        <Surface style={styles.permissionCard} elevation={2}>
          <View style={[styles.permissionIconCircle, styles.errorIconCircle]}>
            <MaterialCommunityIcons
              name="crosshairs-off"
              size={42}
              color="#EF4444"
            />
          </View>
          <Text variant="titleLarge" style={styles.permissionTitle}>
            GPS indisponí­vel
          </Text>
          <Text variant="bodyMedium" style={styles.permissionDescription}>
            {erroGps || 'Não foi possível localizar sua posição atual.'}
          </Text>
          <Button
            mode="contained"
            icon="refresh"
            onPress={inicializarLocalizacao}
            style={styles.permissionPrimaryBtn}
            contentStyle={styles.permissionBtnContent}
          >
            Tentar novamente
          </Button>
        </Surface>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        ref={mapRef}
        style={styles.map}
        originWhitelist={['*']}
        source={{ html: htmlMapa }}
        onMessage={handleWebViewMessage}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
      />

      <SafeAreaView
        style={styles.topOverlay}
        edges={['top']}
        pointerEvents="box-none"
      >
        <View style={styles.searchWrapper}>
          <Searchbar
            placeholder="Buscar clínicas ou pet shops..."
            value={busca}
            onChangeText={setBusca}
            style={styles.searchBar}
            inputStyle={styles.searchInput}
            iconColor="#0D9488"
            elevation={3}
          />

          <View style={styles.pillsRow}>
            {buscandoClinicas ? (
              <View style={styles.loadingPill}>
                <ActivityIndicator size={14} color="#0D9488" />
                <Text variant="labelSmall" style={styles.loadingPillText}>
                  Buscando locais próximos...
                </Text>
              </View>
            ) : (
              <View style={styles.loadingPill}>
                <MaterialCommunityIcons
                  name="map-marker-check-outline"
                  size={15}
                  color="#0D9488"
                />
                <Text variant="labelSmall" style={styles.loadingPillText}>
                  {clinicasFiltradas.length}{' '}
                  {clinicasFiltradas.length === 1
                    ? 'local encontrado'
                    : 'locais encontrados'}
                </Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleVerMaisNoGoogleMaps}
              activeOpacity={0.85}
              style={styles.googleMapsPill}
            >
              <MaterialCommunityIcons
                name="google-maps"
                size={15}
                color="#FFFFFF"
              />
              <Text variant="labelSmall" style={styles.googleMapsPillText}>
                Ver mais no Maps
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <TouchableOpacity
        onPress={handleCentralizarGps}
        activeOpacity={0.85}
        style={[
          styles.gpsButton,
          clinicaSelecionada ? styles.gpsButtonRaised : null,
        ]}
      >
        <MaterialCommunityIcons
          name="crosshairs-gps"
          size={24}
          color="#0D9488"
        />
      </TouchableOpacity>

      {clinicaSelecionada ? (
        <Surface style={styles.bottomSheet} elevation={4}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetTitleContainer}>
              <View style={styles.typePill}>
                <MaterialCommunityIcons
                  name={
                    clinicaSelecionada.tipo === 'Clínica Veterinária'
                      ? 'hospital-building'
                      : 'storefront-outline'
                  }
                  size={14}
                  color="#0D9488"
                />
                <Text variant="labelSmall" style={styles.typePillText}>
                  {clinicaSelecionada.tipo}
                </Text>
              </View>
              <Text variant="titleMedium" style={styles.sheetTitle}>
                {clinicaSelecionada.nome}
              </Text>
            </View>

            <IconButton
              icon="close"
              size={20}
              iconColor="#64748B"
              onPress={() => setClinicaSelecionada(null)}
            />
          </View>

          <View style={styles.sheetMetaRow}>
            <View style={styles.metaChip}>
              <MaterialCommunityIcons
                name="map-marker-distance"
                size={15}
                color="#0D9488"
              />
              <Text variant="labelMedium" style={styles.metaChipText}>
                {formatarDistancia(clinicaSelecionada.distanciaKm)}
              </Text>
            </View>

            <View style={[styles.metaChip, styles.statusChip]}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={15}
                color="#047857"
              />
              <Text
                variant="labelMedium"
                style={[styles.metaChipText, { color: '#047857' }]}
                numberOfLines={1}
              >
                {clinicaSelecionada.status}
              </Text>
            </View>
          </View>

          <View style={styles.addressRow}>
            <MaterialCommunityIcons
              name="map-marker-outline"
              size={16}
              color="#64748B"
            />
            <Text variant="bodySmall" style={styles.addressText}>
              {clinicaSelecionada.endereco}
            </Text>
          </View>

          <Button
            mode="contained"
            icon="directions"
            onPress={() => handleVerRota(clinicaSelecionada)}
            style={styles.routeButton}
            contentStyle={styles.routeButtonContent}
          >
            Ver rota
          </Button>
        </Surface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  searchWrapper: {
    gap: 8,
  },
  searchBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  searchInput: {
    fontSize: 15,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    elevation: 2,
  },
  loadingPillText: {
    color: '#334155',
    fontWeight: '600',
  },
  googleMapsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    elevation: 2,
  },
  googleMapsPillText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  gpsButton: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  gpsButtonRaised: {
    bottom: 240,
  },
  bottomSheet: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetTitleContainer: {
    flex: 1,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 6,
  },
  typePillText: {
    color: '#0F766E',
    fontWeight: '700',
  },
  sheetTitle: {
    color: '#0F172A',
    fontWeight: '700',
  },
  sheetMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusChip: {
    backgroundColor: '#ECFDF5',
    maxWidth: '65%',
  },
  metaChipText: {
    color: '#334155',
    fontWeight: '600',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  addressText: {
    color: '#64748B',
    flex: 1,
  },
  routeButton: {
    borderRadius: 12,
    backgroundColor: '#0D9488',
  },
  routeButtonContent: {
    height: 46,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  permissionIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorIconCircle: {
    backgroundColor: '#FEF2F2',
  },
  permissionTitle: {
    color: '#0F172A',
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  permissionDescription: {
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  permissionPrimaryBtn: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#0D9488',
    marginBottom: 10,
  },
  permissionSecondaryBtn: {
    width: '100%',
    borderRadius: 12,
    borderColor: '#0D9488',
  },
  permissionBtnContent: {
    height: 46,
  },
});
