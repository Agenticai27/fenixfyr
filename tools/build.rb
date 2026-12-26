#!/usr/bin/env ruby
# Builds two sites from one source:  dist/com (fenixfyr.com)  and  dist/ca (fenixfyr.ca)
# Usage: ruby tools/build.rb
require 'erb'
require 'json'
require 'fileutils'
require 'cgi'
require 'time'

module Fenix
  ROOT = File.expand_path('..', __dir__)
  SRC  = File.join(ROOT, 'src')
  DIST = File.join(ROOT, 'dist')
  INSTAGRAM = 'https://www.instagram.com/fenixfyr/'

  def self.data(name) JSON.parse(File.read(File.join(SRC, 'data', "#{name}.json"), encoding: 'utf-8')) end

  class Page
    attr_reader :region, :path, :title, :description, :field, :r, :product, :section
    def initialize(region, data, path:, title:, description:, field:, template:, recipe: nil, product: nil, section: nil)
      @region, @data, @path, @title, @description, @field, @template, @r, @product, @section = region, data, path, title, description, field, template, recipe, product, section
    end

    def ca?; region['key'] == 'ca' end
    def h(s) CGI.escapeHTML(s.to_s) end
    def fill(s) s.gsub(/\{(\w+)\}/) { region['vars'].fetch($1) } end
    def moves; @data[:moves] end
    def recipes; @data[:recipes] end
    def wellness; @data[:wellness] end
    def training?; @data[:site]['training'] end
    def preview?; @data[:preview] end
    def products; @data[:products] end
    def in_section(key) products.select { |p| p['section'] == key } end
    def product_path(p) "/#{p['section']}/#{p['id']}/" end
    def nav
      list = SECTIONS.map { |s| ["/#{s['key']}/", s['name']] }
      training? ? list + [['/workouts/', 'Workouts'], ['/recipes/', 'Recipes'], ['/wellness/', 'Wellness']] : list
    end

    # Only offers with a link for this country are shown. The local preview fills empty ones with a marked sample.
    SAMPLE = { 'sample' => true, 'partner' => 'Partner name', 'product' => 'Their product name and size', 'code' => 'YOURCODE', 'saving' => 'X% off' }.freeze
    def offers(p)
      live = p['offers'].select { |o| o['url'] && !o['url'][region['key']].to_s.empty? }
      live.empty? && preview? ? [SAMPLE] : live
    end

    # False until this country has at least one partner link, so the site never promises codes it doesn't have.
    def selling?; products.any? { |p| offers(p).any? } end

    def neighbours(p)
      list = in_section(p['section'])
      list.rotate(list.index(p) + 1).first(4)
    end
    def logo; @data[:logo] end
    def instagram; INSTAGRAM end
    def url(host = region['host']) "https://#{host}#{path}" end
    def peer_url(p = path) "https://#{region['peer']}#{p}" end
    def asset(p) "/assets/#{p}?v=#{@data[:version]}" end
    def here?(section) path.start_with?(section) end

    def partial(name, locals = {})
      b = binding
      locals.each { |k, v| b.local_variable_set(k, v) }
      ERB.new(File.read(File.join(SRC, 'pages', "_#{name}.erb"), encoding: 'utf-8'), trim_mode: '-').result(b)
    end

    def qty(ing)
      n, unit = ing[region['units']]
      "<span class=\"q\"><span data-qty=\"#{n}\">#{number(n)}</span>#{unit.empty? ? '' : " <span>#{h unit}</span>"}</span>"
    end

    FRACTIONS = { 0.25 => '¼', 0.33 => '⅓', 0.5 => '½', 0.67 => '⅔', 0.75 => '¾' }.freeze
    def number(n)
      return n.to_i.to_s if n == n.to_i
      whole = n.to_i
      frac = FRACTIONS[(n - whole).round(2)]
      return n.to_s unless frac && !ca?
      whole.zero? ? frac : "#{whole}#{frac}"
    end

    def recipe_ld
      JSON.generate('@context' => 'https://schema.org', '@type' => 'Recipe', 'name' => r['name'], 'description' => r['intro'],
        'totalTime' => "PT#{r['minutes']}M", 'recipeYield' => "#{r['serves']} servings", 'recipeCategory' => r['when'],
        'author' => { '@type' => 'Organization', 'name' => 'FENIXFYR' },
        'recipeIngredient' => r['ingredients'].map { |i| n, u = i[region['units']]; [number(n), u, fill(i['item'])].reject { |x| x.to_s.empty? }.join(' ') },
        'recipeInstructions' => r['steps'].map { |s| { '@type' => 'HowToStep', 'text' => fill(s) } }).gsub('</', '<\/')
    end

    def render
      body = partial(@template)
      partial('layout', body: body)
    end
  end

  SECTIONS = [
    { 'key' => 'supplements', 'name' => 'Supplements', 'field' => 'orange', 'groups' => [['gym', 'For the gym'], ['wellness', 'For wellness']],
      'intro' => 'Protein, BCAAs and creatine for training. Vitamins and minerals for the rest of the week.' },
    { 'key' => 'accessories', 'name' => 'Gym accessories', 'field' => 'yellow', 'groups' => [['gym', 'All accessories']],
      'intro' => 'Grips, straps, bands, wraps and belts. Small things that make heavy days go better.' }
  ].freeze

  def self.pages(region, data)
    list = [
      { path: '/', template: 'home', field: 'orange', title: 'FENIXFYR | Gym supplements and accessories', description: 'Protein, BCAAs, creatine, lifting belts, bands and wraps, and what to look for before you buy. Burn old. Build new.' },
      { path: '/disclosure/', template: 'disclosure', field: 'cream', title: 'How we make money | FENIXFYR', description: 'FENIXFYR earns a commission from partner links and codes. Here is how that works.' },
      { path: '/404.html', template: 'missing', field: 'orange', title: 'Page not found | FENIXFYR', description: 'That page is gone.' }
    ]
    SECTIONS.each do |s|
      list << { path: "/#{s['key']}/", template: 'section', field: s['field'], title: "#{s['name']} | FENIXFYR", description: s['intro'], section: s }
      data[:products].select { |p| p['section'] == s['key'] }.each do |p|
        list << { path: "/#{s['key']}/#{p['id']}/", template: 'product', field: p['field'], title: "#{p['name']} | FENIXFYR", description: p['line'].gsub(/\{(\w+)\}/) { region['vars'].fetch($1) }, product: p, section: s }
      end
    end
    list += training_pages(data) if data[:site]['training']
    list.map { |p| Page.new(region, data, **p) }
  end

  # Workouts, recipes and wellness. Off until "training" is true in src/data/site.json.
  def self.training_pages(data)
    list = [
      { path: '/workouts/', template: 'workouts', field: 'orange', title: 'Workouts | FENIXFYR', description: 'Tell us your time, your kit and what you want to train. Get a workout with a timer.' },
      { path: '/recipes/', template: 'recipes', field: 'yellow', title: 'Healthy recipes | FENIXFYR', description: 'Healthy recipes you can cook on a weeknight, with amounts that scale to your table.' },
      { path: '/wellness/', template: 'wellness', field: 'cream', title: 'Wellness | FENIXFYR', description: 'Guided breathing, mobility, sleep and walking. Short routines for the hours you are not training.' }
    ]
    data[:recipes].each do |r|
      list << { path: "/recipes/#{r['id']}/", template: 'recipe', field: 'yellow', title: "#{r['name']} | FENIXFYR", description: r['intro'], recipe: r }
    end
    list
  end

  def self.build(only = nil, preview: false)
    data = { moves: data('moves'), recipes: data('recipes'), wellness: data('wellness'), products: data('products'), site: data('site'), preview: preview, logo: data('logo'), version: Time.now.to_i.to_s(36) }
    data('regions').each_value do |region|
      next if only && region['key'] != only
      out = File.join(DIST, region['key'])
      FileUtils.rm_rf(out)
      FileUtils.mkdir_p(out)
      FileUtils.cp_r(File.join(SRC, 'assets'), out)
      File.write(File.join(out, 'assets/js/moves.js'), "window.FX_MOVES=#{JSON.generate(data[:moves])};\n")
      all = pages(region, data)
      all.each do |page|
        file = page.path.end_with?('/') ? File.join(out, page.path, 'index.html') : File.join(out, page.path)
        FileUtils.mkdir_p(File.dirname(file))
        File.write(file, page.render)
      end
      File.write(File.join(out, 'CNAME'), region['host'] + "\n")
      File.write(File.join(out, 'robots.txt'), "User-agent: *\nAllow: /\nSitemap: https://#{region['host']}/sitemap.xml\n")
      urls = all.reject { |p| p.path == '/404.html' }.map { |p| "  <url><loc>#{p.url}</loc></url>" }.join("\n")
      File.write(File.join(out, 'sitemap.xml'), "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n#{urls}\n</urlset>\n")
    end
  end
end

if $PROGRAM_NAME == __FILE__
  Fenix.build
  puts 'Built dist/com and dist/ca'
  { 'com' => 'fenixfyr.com', 'ca' => 'fenixfyr.ca' }.each do |key, host|
    waiting = Fenix.data('products').reject { |p| p['offers'].any? { |o| o['url'] && !o['url'][key].to_s.empty? } }
    puts "#{host}: #{waiting.size} products still need a partner link" if waiting.any?
  end
end
