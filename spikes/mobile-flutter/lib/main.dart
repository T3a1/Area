import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

// GitHub OAuth app used by the mobile spikes.
const clientId = 'Ov23limgAg77sEUh7bev';
const callbackScheme = 'area-spike';

const strings = {
  'en': {
    'title': 'AREA spike (Flutter)',
    'server': 'Server address',
    'save': 'Save',
    'saved': 'Saved',
    'ping': 'Ping server',
    'unreachable': 'Server unreachable',
    'login': 'Sign in with GitHub',
    'code': 'Code received',
  },
  'fr': {
    'title': 'Spike AREA (Flutter)',
    'server': 'Adresse du serveur',
    'save': 'Enregistrer',
    'saved': 'Enregistré',
    'ping': 'Tester le serveur',
    'unreachable': 'Serveur injoignable',
    'login': 'Se connecter avec GitHub',
    'code': 'Code reçu',
  },
};

void main() => runApp(
  const MaterialApp(
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    supportedLocales: [Locale('en'), Locale('fr')],
    home: HomePage(),
  ),
);

class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  final server = TextEditingController();
  String result = '';

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then(
      (prefs) => server.text = prefs.getString('server') ?? '',
    );
  }

  // Strings follow the system language (English if not French).
  String t(String key) =>
      strings[Localizations.localeOf(context).languageCode]![key]!;

  Future<void> save() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('server', server.text);
    setState(() => result = t('saved'));
  }

  Future<void> ping() async {
    try {
      final response = await http
          .get(Uri.parse('${server.text}/ping'))
          .timeout(const Duration(seconds: 5));
      setState(() => result = '${response.statusCode} ${response.body}');
    } catch (_) {
      setState(() => result = t('unreachable'));
    }
  }

  // Opens GitHub in a Custom Tab; the redirect comes back through the
  // area-spike:// deep link caught by the plugin's CallbackActivity.
  Future<void> login() async {
    final url = Uri.https('github.com', '/login/oauth/authorize', {
      'client_id': clientId,
      'redirect_uri': '$callbackScheme://oauth/callback',
    });
    try {
      final redirect = await FlutterWebAuth2.authenticate(
        url: url.toString(),
        callbackUrlScheme: callbackScheme,
      );
      final code = Uri.parse(redirect).queryParameters['code'];
      setState(() => result = '${t('code')}: $code');
    } catch (e) {
      setState(() => result = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t('title'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: server,
            keyboardType: TextInputType.url,
            decoration: InputDecoration(
              labelText: t('server'),
              hintText: 'http://10.0.2.2:8080',
            ),
          ),
          const SizedBox(height: 8),
          ElevatedButton(onPressed: save, child: Text(t('save'))),
          ElevatedButton(onPressed: ping, child: Text(t('ping'))),
          ElevatedButton(onPressed: login, child: Text(t('login'))),
          const SizedBox(height: 16),
          Text(result),
        ],
      ),
    );
  }
}
