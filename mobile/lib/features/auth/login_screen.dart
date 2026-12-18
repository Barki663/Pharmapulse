import 'package:flutter/material.dart';
import '../../core/network/auth_api.dart';
import '../dashboard/dashboard_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _employeeCode = TextEditingController();
  final _password = TextEditingController();
  final _api = AuthApi();
  bool _employeeLogin = false;
  bool _obscure = true;
  bool _busy = false;
  bool _checkingSession = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    try {
      final user = await _api.restoreSession();
      if (!mounted) return;
      if (user != null) {
        Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
          builder: (_) => DashboardScreen(user: user),
        ));
        return;
      }
    } catch (_) {
      await _api.signOut();
    } finally {
      if (mounted) setState(() => _checkingSession = false);
    }
  }

  @override
  void dispose() {
    _identifier.dispose();
    _employeeCode.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _busy = true; _error = null; });
    try {
      final result = await _api.login(
        password: _password.text,
        identifier: _employeeLogin ? null : _identifier.text,
        employeeCode: _employeeLogin ? _employeeCode.text : null,
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
        builder: (_) => DashboardScreen(user: result['user'] as Map<String, dynamic>?),
      ));
    } catch (e) {
      if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    CircleAvatar(radius: 34, backgroundColor: colors.primaryContainer,
                      child: Icon(Icons.medical_services_rounded, size: 34, color: colors.onPrimaryContainer)),
                    const SizedBox(height: 18),
                    Text('PharmaPulse', textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    Text('Field force intelligence', textAlign: TextAlign.center,
                      style: TextStyle(color: colors.onSurfaceVariant)),
                    const SizedBox(height: 30),
                    SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment(value: false, label: Text('Admin login'), icon: Icon(Icons.admin_panel_settings_outlined)),
                        ButtonSegment(value: true, label: Text('Employee login'), icon: Icon(Icons.badge_outlined)),
                      ],
                      selected: {_employeeLogin},
                      onSelectionChanged: _busy ? null : (value) => setState(() { _employeeLogin = value.first; _error = null; }),
                    ),
                    const SizedBox(height: 20),
                    if (_employeeLogin) ...[
                      TextFormField(controller: _employeeCode, decoration: const InputDecoration(labelText: 'Employee code', prefixIcon: Icon(Icons.badge_outlined), border: OutlineInputBorder()),
                        keyboardType: TextInputType.number, validator: (v) => (v == null || v.trim().isEmpty) ? 'Enter your employee code' : null),
                    ] else
                      TextFormField(controller: _identifier, decoration: const InputDecoration(labelText: 'Email or phone number', prefixIcon: Icon(Icons.person_outline), border: OutlineInputBorder()),
                        keyboardType: TextInputType.emailAddress, validator: (v) => (v == null || v.trim().isEmpty) ? 'Enter your email or phone' : null),
                    const SizedBox(height: 14),
                    TextFormField(controller: _password, obscureText: _obscure,
                      decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), border: const OutlineInputBorder(),
                        suffixIcon: IconButton(onPressed: () => setState(() => _obscure = !_obscure), icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined))),
                      validator: (v) => (v == null || v.length < 8) ? 'Password must be at least 8 characters' : null,
                      onFieldSubmitted: (_) { if (!_busy) _submit(); }),
                    if (_error != null) ...[
                      const SizedBox(height: 14),
                      Text(_error!, style: TextStyle(color: colors.error), textAlign: TextAlign.center),
                    ],
                    const SizedBox(height: 22),
                    FilledButton.icon(onPressed: (_busy || _checkingSession) ? null : _submit,
                      icon: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.login_rounded),
                      label: Text(_checkingSession ? 'Checking session…' : (_busy ? 'Signing in…' : 'Sign in')),
                      style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16))),
                    const SizedBox(height: 18),
                    Text('Forgot your password? Contact your Company Admin.', textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: colors.onSurfaceVariant)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
