import 'package:flutter/material.dart';
import '../../core/network/auth_api.dart';
import '../auth/login_screen.dart';
import '../doctors/doctor_crm_screen.dart';
import '../field_operations/field_operations_screen.dart';
import '../expenses/expenses_screen.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, this.user});
  final Map<String, dynamic>? user;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('PharmaPulse', style: TextStyle(fontWeight: FontWeight.w800)),
            Text('Field force intelligence', style: TextStyle(fontSize: 12)),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Sign out',
            onPressed: () async {
              await AuthApi().signOut();
              if (context.mounted) {
                Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
                  (route) => false,
                );
              }
            },
            icon: const Icon(Icons.logout_rounded),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [colors.primary, colors.tertiary],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Welcome, ${user?['fullName'] ?? 'team member'}', style: const TextStyle(color: Colors.white70)),
                SizedBox(height: 6),
                Text(
                  'Welcome to PharmaPulse',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                SizedBox(height: 6),
                const Text(
                  'Monitor performance. Build better medical representatives.',
                  style: TextStyle(color: Colors.white),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const Text('Platform modules', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          const _ModuleTile(icon: Icons.insights_rounded, title: 'Sales & targets', subtitle: 'Distributor reports, achievement and forecasts'),
          _ModuleTile(icon: Icons.location_on_outlined, title: 'Field operations', subtitle: 'Attendance, visits, GPS and daily reports', onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => FieldOperationsScreen(user: user)))),
          _ModuleTile(icon: Icons.receipt_long_outlined, title: 'Expense management', subtitle: 'Monthly calendar, travel claims and approvals', onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ExpensesScreen(user: user)))),
          _ModuleTile(icon: Icons.medical_services_outlined, title: 'Doctor CRM', subtitle: 'Doctor profiles, coverage and visit history', onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const DoctorCrmScreen()))),
          const _ModuleTile(icon: Icons.record_voice_over_outlined, title: 'AI Doctor Chamber', subtitle: 'Voice-based product presentation practice'),
          const _ModuleTile(icon: Icons.video_call_outlined, title: 'Meeting Hall', subtitle: 'Live meetings, webinars and training'),
          const SizedBox(height: 12),
          Text(
            'Development foundation • Demo interface only',
            textAlign: TextAlign.center,
            style: TextStyle(color: colors.onSurfaceVariant, fontSize: 12),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {},
        icon: const Icon(Icons.pets_rounded),
        label: const Text('Pulse Buddy'),
      ),
    );
  }
}

class _ModuleTile extends StatelessWidget {
  const _ModuleTile({required this.icon, required this.title, required this.subtitle, this.onTap});

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 9),
        child: ListTile(
          leading: CircleAvatar(child: Icon(icon)),
          title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: Text(subtitle),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: onTap,
        ),
      );
}
