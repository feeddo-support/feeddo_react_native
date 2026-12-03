require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))
fabric_enabled = ENV['RCT_NEW_ARCH_ENABLED'] == '1'

Pod::Spec.new do |s|
  s.name         = "feeddo-react-native"
  s.version      = package['version']
  s.summary      = package['description']
  s.license      = package['license']
  s.authors      = package['author']
  s.homepage     = package['homepage']

  s.source       = { :git => "https://github.com/feeddo-support/feeddo_react_native.git", :tag => "v#{s.version}" }
  s.platforms    = { :ios => "13.4" }
  s.source_files = "ios/**/*.{h,m,mm}"

  s.frameworks      = "UIKit", "Foundation", "AVKit", "AVFoundation", "UserNotifications"
  s.weak_frameworks = "PhotosUI", "UniformTypeIdentifiers"

  if fabric_enabled && respond_to?(:install_modules_dependencies, true)
    install_modules_dependencies(s)
  else
    s.dependency "React-Core"
  end
end
