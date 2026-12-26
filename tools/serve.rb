#!/usr/bin/env ruby
# Local preview. Rebuilds when anything in src/ changes.
# Usage: ruby tools/serve.rb com 4173     ruby tools/serve.rb ca 4174
require 'webrick'
require_relative 'build'

key  = ARGV[0] || 'com'
port = (ARGV[1] || (key == 'ca' ? 4174 : 4173)).to_i
root = File.join(Fenix::DIST, key)
abort "Unknown site '#{key}'. Use com or ca." unless %w[com ca].include?(key)

stamp = -> { Dir[File.join(Fenix::SRC, '**', '*')].map { |f| File.mtime(f).to_f }.max }
built = nil
lock  = Mutex.new
fresh = lambda do
  lock.synchronize do
    now = stamp.call
    next if now == built && File.exist?(File.join(root, 'index.html'))
    Fenix.build(key, preview: true)
    built = now
  end
end
fresh.call

mime = WEBrick::HTTPUtils::DefaultMimeTypes.merge('svg' => 'image/svg+xml', 'js' => 'text/javascript', 'xml' => 'application/xml')
server = WEBrick::HTTPServer.new(Port: port, BindAddress: '127.0.0.1', MimeTypes: mime, AccessLog: [], Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
server.mount_proc('/') do |req, res|
  path = req.path
  fresh.call if path.end_with?('/') || path.end_with?('.html')
  file = File.expand_path('.' + path, root)
  file = File.join(file, 'index.html') if File.directory?(file)
  ok = file.start_with?(root + '/') && File.file?(file)
  file = File.join(root, '404.html') unless ok
  res.status = ok ? 200 : 404
  res['Content-Type'] = WEBrick::HTTPUtils.mime_type(file, mime)
  res['Content-Type'] += '; charset=utf-8' if res['Content-Type'] =~ /text|xml|svg/
  res['Cache-Control'] = 'no-store'
  res.body = File.binread(file)
end
trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
puts "#{key == 'ca' ? 'fenixfyr.ca' : 'fenixfyr.com'} preview: http://localhost:#{port}"
$stdout.flush
server.start
