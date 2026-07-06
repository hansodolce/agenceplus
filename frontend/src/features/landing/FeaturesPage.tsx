import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Building2, FileText, BarChart3, Users, Zap, Shield, Home, DollarSign, ClipboardCheck, Bell, Settings, Share2 } from 'lucide-react';

const features = [
  {
    icon: Building2, title: 'Gestion des biens', desc: 'Ajoutez et gérez vos immeubles, propriétés et unités avec une interface intuitive. Visualisez l\'occupation, l\'état et l\'historique de chaque bien.',
    details: ['Immeubles avec liste d\'unités', 'Propriétés avec charges associées', 'Photos et documents par bien', 'Statut d\'occupation en temps réel'],
  },
  {
    icon: Users, title: 'Propriétaires & Locataires', desc: 'Un carnet d\'adresses complet pour tous vos contacts. Historique des contrats, documents et transactions par personne.',
    details: ['Fiches détaillées avec historique', 'Contrats actifs et archivés', 'Documents associés', 'Suivi des paiements'],
  },
  {
    icon: FileText, title: 'Contrats & Documents', desc: 'Générez des baux, quittances de loyer, attestations et mises en demeure en un clic. Tous vos documents centralisés.',
    details: ['Modèles de contrat personnalisables', 'Génération PDF automatique', 'Quittances et reçus', 'Mise en demeure et relances'],
  },
  {
    icon: DollarSign, title: 'Loyers & Paiements', desc: 'Suivez les loyers, les paiements et les impayés. Gérez les charges et les dépôts de garantie.',
    details: ['Saisie des loyers mensuels', 'Suivi des paiements reçus/en attente', 'Relances automatiques', 'Gestion des charges locatives'],
  },
  {
    icon: BarChart3, title: 'Tableau de bord & Rapports', desc: 'Visualisez vos indicateurs clés : revenus, taux d\'occupation, loyers impayés. Exportez des rapports détaillés.',
    details: ['Indicateurs en temps réel', 'Graphiques et statistiques', 'Export PDF des rapports', 'Filtres par période et agence'],
  },
  {
    icon: Zap, title: 'Reversements propriétaires', desc: 'Calculez et suivez les reversements aux propriétaires avec commission incluse.',
    details: ['Calcul automatique des commissions', 'Historique des reversements', 'États des règlements', 'Export des relevés'],
  },
  {
    icon: ClipboardCheck, title: 'Maintenance & Inspections', desc: 'Planifiez et suivez les travaux de maintenance et les inspections périodiques.',
    details: ['Demandes de maintenance', 'Suivi des interventions', 'Inspections programmées', 'Gestion des prestataires'],
  },
  {
    icon: Bell, title: 'Notifications & Alertes', desc: 'Restez informé des échéances, impayés et événements importants.',
    details: ['Alertes loyers impayés', 'Rappels de contrats', 'Notifications en temps réel', 'Centre de notifications'],
  },
  {
    icon: Shield, title: 'Sécurité & Conformité', desc: 'Vos données sont stockées de manière sécurisée avec des accès basés sur les rôles.',
    details: ['Authentification sécurisée', 'Gestion des rôles et permissions', 'Données chiffrées', 'Conformité RGPD'],
  },
  {
    icon: Settings, title: 'Paramètres personnalisables', desc: 'Configurez votre agence, vos templates de charges et vos préférences.',
    details: ['Configuration de l\'agence', 'Templates de charges', 'Préférences utilisateur', 'Personnalisation des documents'],
  },
  {
    icon: Share2, title: 'Multi-agences', desc: 'Gérez plusieurs agences depuis un seul compte avec des données isolées.',
    details: ['Comptes multi-agences', 'Données isolées par agence', 'Tableau de bord consolidé', 'Gestion des utilisateurs'],
  },
  {
    icon: Home, title: 'Portfolio complet', desc: 'Une vue d\'ensemble de tout votre patrimoine immobilier en un coup d\'œil.',
    details: ['Vue globale du portfolio', 'Répartition par type de bien', 'Indicateurs de performance', 'Export des données'],
  },
];

export function FeaturesPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100 sticky top-0 bg-white/90 backdrop-blur z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-bold text-xl">
            <img src="/pwa-icon.svg" alt="AgencePlus" className="h-8 w-8 rounded-lg" />
            AgencePlus
          </Link>
          <nav className="flex items-center gap-6">
            <Link to="/login"><Button variant="ghost" size="sm">Connexion</Button></Link>
            <Link to="/register"><Button size="sm">Essai gratuit</Button></Link>
          </nav>
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">Toutes les fonctionnalités</h1>
          <p className="text-lg text-gray-600">Découvrez comment AgencePlus peut transformer votre gestion immobilière.</p>
        </div>

        <div className="space-y-16">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className={`flex flex-col ${i % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'} gap-8 items-center`}>
                <div className="flex-1">
                  <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon className="h-7 w-7 text-primary" />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-3">{f.title}</h2>
                  <p className="text-gray-600 mb-4 leading-relaxed">{f.desc}</p>
                  <ul className="space-y-2">
                    {f.details.map((d) => (
                      <li key={d} className="flex items-center gap-2 text-sm text-gray-600">
                        <div className="h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex-1 bg-gray-50 rounded-2xl h-64 flex items-center justify-center text-gray-300 text-6xl font-bold">
                  <Icon className="h-24 w-24 text-primary/20" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-primary py-16">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-6">Prêt à essayer ?</h2>
          <Link to="/register"><Button size="lg" variant="secondary">Commencer gratuitement</Button></Link>
        </div>
      </section>

      <footer className="bg-gray-900 text-gray-400 py-8 text-center text-sm">
        &copy; {new Date().getFullYear()} AgencePlus. Tous droits réservés.
      </footer>
    </div>
  );
}
