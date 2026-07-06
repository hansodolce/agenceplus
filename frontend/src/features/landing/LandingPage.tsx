import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { Building2, FileText, Shield, BarChart3, Users, Zap, CheckCircle, ArrowRight, Menu, X } from 'lucide-react';

const features = [
  { icon: Building2, title: 'Gestion des biens', desc: 'Gérez vos propriétés, immeubles et unités en un seul endroit.' },
  { icon: Users, title: 'Propriétaires & Locataires', desc: 'Suivez vos propriétaires et locataires avec un historique complet.' },
  { icon: FileText, title: 'Contrats & Quittances', desc: 'Générez des baux, quittances et attestations en un clic.' },
  { icon: BarChart3, title: 'Tableau de bord', desc: 'Visualisez vos revenus, taux d\'occupation et indicateurs clés.' },
  { icon: Zap, title: 'Paiements automatiques', desc: 'Suivez les loyers, relances et reversements aux propriétaires.' },
  { icon: Shield, title: 'Documents sécurisés', desc: 'Stockez et gérez tous vos documents en toute sécurité.' },
];

const testimonials = [
  { name: 'Mamadou Diallo', role: 'Agent immobilier', text: 'AgencePlus a transformé ma façon de gérer mes biens. Gain de temps énorme !' },
  { name: 'Aïssatou Ndiaye', role: 'Propriétaire', text: 'Je peux suivre mes revenus en temps réel. Excellent outil.' },
  { name: 'Omar Sall', role: 'Directeur d\'agence', text: 'La solution la plus complète que j\'ai utilisée. Je recommande.' },
];

export function LandingPage() {
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100 sticky top-0 bg-white/90 backdrop-blur z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2.5 font-bold text-xl">
              <img src="/pwa-icon.svg" alt="AgencePlus" className="h-8 w-8 rounded-lg" />
              AgencePlus
            </Link>

            <nav className="hidden md:flex items-center gap-8">
              <Link to="/features" className="text-sm text-gray-600 hover:text-gray-900">Fonctionnalités</Link>
              <Link to="/about" className="text-sm text-gray-600 hover:text-gray-900">À propos</Link>
              <Link to="/contact" className="text-sm text-gray-600 hover:text-gray-900">Contact</Link>
              <Link to="/login"><Button variant="ghost" size="sm">Connexion</Button></Link>
              <Link to="/register"><Button size="sm">Essai gratuit</Button></Link>
            </nav>

            <button className="md:hidden" onClick={() => setMobileMenu(!mobileMenu)}>
              {mobileMenu ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>

          {mobileMenu && (
            <div className="md:hidden pb-4 space-y-3">
              <Link to="/features" className="block text-sm text-gray-600 py-2" onClick={() => setMobileMenu(false)}>Fonctionnalités</Link>
              <Link to="/about" className="block text-sm text-gray-600 py-2" onClick={() => setMobileMenu(false)}>À propos</Link>
              <Link to="/contact" className="block text-sm text-gray-600 py-2" onClick={() => setMobileMenu(false)}>Contact</Link>
              <div className="flex gap-2 pt-2">
                <Link to="/login"><Button variant="outline" size="sm">Connexion</Button></Link>
                <Link to="/register"><Button size="sm">Essai gratuit</Button></Link>
              </div>
            </div>
          )}
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 md:pt-32 md:pb-24">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Zap className="h-4 w-4" />
            ERP Immobilier nouvelle génération
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-gray-900 mb-6">
            Gérez votre patrimoine immobilier simplement
          </h1>
          <p className="text-lg md:text-xl text-gray-600 mb-10 leading-relaxed">
            La plateforme tout-en-un pour les agences immobilières, propriétaires et gestionnaires.
            Suivez vos biens, contrats, loyers et documents en temps réel.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register"><Button size="lg" className="text-base px-8">Commencer gratuitement <ArrowRight className="ml-2 h-5 w-5" /></Button></Link>
            <Link to="/login"><Button variant="outline" size="lg" className="text-base px-8">Se connecter</Button></Link>
          </div>
        </div>
      </section>

      <section className="bg-gray-50 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Tout ce dont vous avez besoin</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Une solution complète pour gérer votre activité immobilière au quotidien.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bg-white rounded-xl p-6 border border-gray-100 hover:shadow-lg transition-shadow">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
                  <p className="text-sm text-gray-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Ils nous font confiance</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Découvrez ce que nos utilisateurs disent de nous.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((t) => (
              <div key={t.name} className="bg-gray-50 rounded-xl p-6">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => <CheckCircle key={i} className="h-4 w-4 text-yellow-400 fill-yellow-400" />)}
                </div>
                <p className="text-gray-700 mb-4 italic">"{t.text}"</p>
                <div>
                  <p className="font-semibold text-gray-900">{t.name}</p>
                  <p className="text-sm text-gray-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">Prêt à simplifier votre gestion ?</h2>
          <p className="text-lg text-white/80 mb-10 max-w-2xl mx-auto">Rejoignez des centaines d'agences qui utilisent déjà AgencePlus au quotidien.</p>
          <Link to="/register"><Button size="lg" variant="secondary" className="text-base px-8">Commencer maintenant — C'est gratuit</Button></Link>
        </div>
      </section>

      <footer className="bg-gray-900 text-gray-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5 font-bold text-xl text-white mb-4">
                <img src="/pwa-icon.svg" alt="AgencePlus" className="h-8 w-8 rounded-lg" />
                AgencePlus
              </div>
              <p className="text-sm">ERP immobilier nouvelle génération.</p>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Produit</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/features" className="hover:text-white">Fonctionnalités</Link></li>
                <li><Link to="/about" className="hover:text-white">À propos</Link></li>
                <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Support</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="mailto:contact@agenceplus.app" className="hover:text-white">contact@agenceplus.app</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-3">Légal</h4>
              <ul className="space-y-2 text-sm">
                <li><span className="hover:text-white cursor-pointer">Mentions légales</span></li>
                <li><span className="hover:text-white cursor-pointer">Confidentialité</span></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-sm text-center">
            &copy; {new Date().getFullYear()} AgencePlus. Tous droits réservés.
          </div>
        </div>
      </footer>
    </div>
  );
}
